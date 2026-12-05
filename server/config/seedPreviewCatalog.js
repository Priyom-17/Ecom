import Product from '../models/Product.js';

const previewProducts = [
  { _id: '000000000000000000000101', name: 'Wireless Mouse', description: 'Compact wireless mouse with adjustable sensitivity for everyday work.', price: 850 },
  { _id: '000000000000000000000102', name: 'USB-C Hub', description: 'Portable USB-C hub with HDMI, USB and memory card ports.', price: 2450 },
  { _id: '000000000000000000000103', name: 'Mechanical Keyboard', description: 'Compact mechanical keyboard with tactile switches and a detachable cable.', price: 3950 },
];

export default async function seedPreviewCatalog() {
  if (process.env.SEED_PREVIEW_CATALOG !== 'true') return;
  if (await Product.exists({})) return;

  await Product.bulkWrite(previewProducts.map(product => ({
    updateOne: {
      filter: { _id: product._id },
      update: { $setOnInsert: product },
      upsert: true,
    },
  })));
}
