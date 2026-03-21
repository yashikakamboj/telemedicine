class AddFormTemplateIdsToAiPromptBindings < ActiveRecord::Migration[7.1]
  def change
    add_column :ai_prompt_bindings, :form_template_ids, :jsonb, null: false, default: []
  end
end
