class RenameModelNameInAiRuns < ActiveRecord::Migration[8.1]
  def change
    if column_exists?(:ai_runs, :model_name)
      rename_column :ai_runs, :model_name, :llm_model
    end
  end
end
