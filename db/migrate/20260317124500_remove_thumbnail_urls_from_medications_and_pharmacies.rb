class RemoveThumbnailUrlsFromMedicationsAndPharmacies < ActiveRecord::Migration[8.1]
  def change
    remove_column :medications, :thumbnail_url, :string
    remove_column :pharmacies, :thumbnail_url, :string
  end
end
