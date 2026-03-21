Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      namespace :dashboard do
        post "auth/register", to: "auth#register"
        post "auth/login", to: "auth#login"
        get "auth/me", to: "auth#me"

        resources :patients, only: %i[index show create update] do
          resources :addresses, controller: "patient_addresses", only: %i[index create update destroy]
          patch "addresses/:address_id/set_primary", to: "patient_addresses#set_primary"
          member do
            post :weights, to: "patients#create_weight"
          end
        end
        resources :form_requests, only: %i[index show update] do
          member do
            post :run_ai
            post :approve
          end
        end
        resources :follow_up_forms, only: %i[index show] do
          member do
            post :run_ai
          end
        end
        resources :orders, only: %i[index show create update] do
          member do
            post :dispatch_order, path: "dispatch"
          end
        end
        resources :discounts, only: %i[index show create update]
        resources :medications, only: %i[index show create update]
        resources :packages, only: %i[show create update]
        resources :pharmacies, only: %i[index show create update]
        resources :invoices, only: %i[index show update]
        resources :tasks, only: %i[index create update]
        resources :users, only: %i[index show]
        resources :service_types, only: %i[index show create update destroy]
        resources :ai_prompts, only: %i[index show create update destroy] do
          collection do
            get :key_catalog
          end
        end
        resources :email_logs, only: %i[index show]
        resources :sms_logs, only: %i[index show]
        resources :api_logs, only: %i[index show]
        get :catalog, to: "catalog#index"
        get :summary, to: "summary#index"

        namespace :form_builder do
          resources :forms, only: %i[index show create update] do
            member do
              post :publish
              post :archive
            end
          end
        end
      end

      namespace :patient do
        post "auth/register", to: "auth#register"
        post "auth/login", to: "auth#login"
        get "auth/me", to: "auth#me"

        resource :profile, only: %i[show update], controller: "profile"
        resources :addresses, only: %i[index create update destroy] do
          member do
            patch :set_primary
          end
        end
        resources :form_requests, only: %i[index show create]
        resources :follow_up_forms, only: %i[index create]
        resources :orders, only: %i[index show]
        resources :subscriptions, only: %i[index show]
        resources :invoices, only: %i[index show] do
          member do
            post :pay
          end
        end
        post "billing/setup_intent", to: "billing#setup_intent"
        resources :weights, only: %i[index create]
      end

      namespace :portfolio do
        get :catalog, to: "catalog#index"
        get "availability/:medication_slug/:state_code", to: "availability#show"
        post :intake_submissions, to: "form_submissions#create"

        resources :forms, only: %i[index show], param: :slug do
          post :sessions, to: "form_sessions#create", on: :member
        end

        resources :form_sessions, only: %i[show] do
          member do
            post :answer, to: "form_sessions#answer"
            post :complete, to: "form_sessions#complete"
            post :auth, to: "form_session_auth#upsert"
            post "payment/setup_intent", to: "form_session_payments#setup_intent"
            post "payment/confirm", to: "form_session_payments#confirm"
          end
        end
      end

      namespace :third_party do
        get :health, to: "health#show"
        post "stripe/webhook", to: "stripe_webhooks#create"
      end
    end
  end
end
