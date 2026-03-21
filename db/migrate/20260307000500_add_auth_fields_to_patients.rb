class AddAuthFieldsToPatients < ActiveRecord::Migration[8.1]
  def change
    add_column :patients, :password_digest, :string unless column_exists?(:patients, :password_digest)

    unique_email_index_exists = connection.indexes(:patients).any? do |idx|
      idx.columns == ["email"] && idx.unique
    end
    add_index :patients, :email, unique: true, name: "index_patients_on_email_unique" unless unique_email_index_exists
  end
end
