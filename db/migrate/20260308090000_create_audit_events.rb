class CreateAuditEvents < ActiveRecord::Migration[8.1]
  def change
    create_table :audit_events, id: :uuid do |t|
      t.references :actor_user, type: :uuid, foreign_key: { to_table: :users }
      t.string :action, null: false
      t.string :resource_type, null: false
      t.string :resource_id
      t.jsonb :metadata, null: false, default: {}
      t.string :request_id
      t.string :ip_address
      t.datetime :occurred_at, null: false

      t.timestamps
    end

    add_index :audit_events, :occurred_at
    add_index :audit_events, [:resource_type, :resource_id, :occurred_at], name: "idx_audit_events_resource_timeline"
    add_index :audit_events, [:action, :occurred_at]
  end
end
