class AddThumbnailUrlsToMedicationsAndPharmacies < ActiveRecord::Migration[8.1]
  def change
    add_column :medications, :thumbnail_url, :string
    add_column :pharmacies, :thumbnail_url, :string
  end
end
