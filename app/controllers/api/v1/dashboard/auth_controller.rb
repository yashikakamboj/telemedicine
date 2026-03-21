module Api
  module V1
    module Dashboard
      class AuthController < BaseController
        skip_before_action :authenticate_user!, only: %i[register login]
        skip_before_action :authorize_dashboard_access!, only: %i[register login]

        def register
          unless allow_public_dashboard_registration?
            return render_error(
              message: "Dashboard sign-up is disabled. Please contact an administrator.",
              status: :forbidden,
              code: "registration_disabled"
            )
          end

          user = ::User.new(register_params)
          user.email = user.email.to_s.downcase.strip
          user.active = true if user.active.nil?

          if user.save
            assign_roles_for_registration(user)

            token = Auth::TokenService.issue_for_user(user)
            return render_success(data: {
              token: token,
              token_type: "Bearer",
              user: serialize_user(user)
            }, status: :created)
          end

          render_error(message: "Unable to register user", details: user.errors.full_messages)
        end

        def login
          user = ::User.find_by(email: login_params[:email].to_s.downcase.strip)
          unless user&.authenticate(login_params[:password].to_s)
            return render_error(message: "Invalid email or password", status: :unauthorized, code: "invalid_credentials")
          end

          unless user.active?
            return render_error(message: "Your account is inactive. Contact administrator.", status: :forbidden, code: "inactive_user")
          end

          unless user.has_any_role?("admin", "consultant")
            return render_error(message: "Dashboard access is not enabled for this account.", status: :forbidden, code: "forbidden")
          end

          user.update(last_login_at: Time.current)
          token = Auth::TokenService.issue_for_user(user)

          render_success(data: {
            token: token,
            token_type: "Bearer",
            user: serialize_user(user)
          })
        end

        def me
          render_success(data: { user: serialize_user(current_user) })
        end

        private

        def login_params
          params.require(:auth).permit(:email, :password)
        end

        def register_params
          params.require(:user).permit(:email, :password, :password_confirmation, :first_name, :last_name, :phone, :active)
        end

        def allow_public_dashboard_registration?
          return true if ActiveModel::Type::Boolean.new.cast(ENV["DASHBOARD_ALLOW_PUBLIC_REGISTER"])

          ::User.count.zero?
        end

        def assign_roles_for_registration(user)
          admin_role = ::Role.find_or_create_by!(name: "admin")
          consultant_role = ::Role.find_or_create_by!(name: "consultant")

          first_user = ::User.count == 1
          roles = first_user ? [admin_role, consultant_role] : [consultant_role]
          roles.each do |role|
            ::UserRole.find_or_create_by!(user_id: user.id, role_id: role.id)
          end
        end

        def serialize_user(user)
          {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            phone: user.phone,
            active: user.active,
            roles: user.roles.pluck(:name)
          }
        end
      end
    end
  end
end
