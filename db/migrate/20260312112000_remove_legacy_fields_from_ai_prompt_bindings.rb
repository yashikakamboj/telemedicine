class RemoveLegacyFieldsFromAiPromptBindings < ActiveRecord::Migration[8.1]
  def change
    remove_column :ai_prompt_bindings, :form_types, :jsonb if column_exists?(:ai_prompt_bindings, :form_types)
    remove_column :ai_prompt_bindings, :input_paths, :jsonb if column_exists?(:ai_prompt_bindings, :input_paths)
  end
end
