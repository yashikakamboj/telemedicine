module Api
  module V1
    module Portfolio
      class FormSessionsController < FormSessionsBaseController
        before_action :set_intake_form_session, only: %i[show answer complete]

        def create
          form = IntakeFormTemplate.published.find_by(slug: params[:slug].to_s.downcase)
          unless form
            return render_error(message: "Form not found", status: :not_found, code: "form_not_found")
          end

          session = form.intake_form_sessions.new(
            patient: current_patient_from_bearer_token,
            intake_form_version: form.version,
            expires_at: 30.days.from_now,
            metadata: create_metadata
          )

          engine = FormBuilder::SessionEngine.new(session)
          payload = engine.bootstrap!

          render_success(data: payload.merge(session_token: session.access_token), status: :created)
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to create form session", details: e.record.errors.full_messages)
        rescue FormBuilder::Error => e
          render_error(message: e.message, status: :unprocessable_entity, code: "form_flow_error")
        end

        def show
          payload = FormBuilder::SessionEngine.new(@intake_form_session).bootstrap!
          render_success(data: payload)
        rescue FormBuilder::Error => e
          render_error(message: e.message, status: :unprocessable_entity, code: "form_flow_error")
        end

        def answer
          payload = FormBuilder::SessionEngine.new(@intake_form_session).submit!(
            screen_id: params[:screen_id],
            answers: answer_params
          )

          render_success(data: payload)
        rescue FormBuilder::ValidationError => e
          render_error(message: e.message, status: :unprocessable_entity, code: "invalid_answers", details: e.details)
        rescue FormBuilder::Error => e
          render_error(message: e.message, status: :unprocessable_entity, code: "form_flow_error")
        end

        def complete
          form_request = FormBuilder::SessionFinalizer.call(session: @intake_form_session)

          render_success(data: {
            form_request_id: form_request.id,
            status: form_request.status,
            submitted_at: @intake_form_session.submitted_at
          })
        rescue FormBuilder::Error => e
          render_error(message: e.message, status: :unprocessable_entity, code: "form_submission_error")
        rescue ActiveRecord::RecordInvalid => e
          render_error(message: "Unable to finalize form submission", details: e.record.errors.full_messages)
        end

        private

        def answer_params
          raw = params[:answers]
          return {} if raw.blank?
          return raw.to_unsafe_h if raw.is_a?(ActionController::Parameters)

          raw.to_h
        rescue StandardError
          {}
        end

        def create_metadata
          {
            "request_id" => request.request_id,
            "ip" => request.remote_ip,
            "user_agent" => request.user_agent.to_s.truncate(500)
          }
        end
      end
    end
  end
end
