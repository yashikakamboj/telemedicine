class AddFormTypesToAiPromptBindings < ActiveRecord::Migration[7.1]
  def change
    add_column :ai_prompt_bindings, :form_types, :jsonb, null: false, default: []

    remove_index :ai_prompt_bindings, name: "idx_ai_prompt_bindings_target_key"
    add_index :ai_prompt_bindings,
              %i[target_type output_key ai_prompt_id],
              unique: true,
              name: "idx_ai_prompt_bindings_target_key_prompt"
  end
end
