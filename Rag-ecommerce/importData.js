import fs from 'fs';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const client = new MongoClient(process.env.MONGODB_URI);
const dbName = process.env.MONGODB_DB;

async function importData() {
  try {
    await client.connect();
    const db = client.db(dbName);

    const products = JSON.parse(fs.readFileSync('./data/products.json', 'utf-8'));
    const orders = JSON.parse(fs.readFileSync('./data/orders.json', 'utf-8'));
    const rawLeclerc = JSON.parse(fs.readFileSync('./data/eau-et-boisson.json', 'utf-8'));

    // 🛠️ On mappe les données Leclerc
    const leclercProducts = rawLeclerc.map(item => {
      const variant = item.variants?.[0];
      const offer = variant?.offers?.[0];

      return {
        id: item.id,
        name: item.label,
        description: `${variant?.label || ''} - ${variant?.attributes?.find(attr => attr.code === 'couleur')?.value?.label || ''}`,
        category: item.families?.[item.families.length - 1]?.label || 'Inconnu',
        price: offer?.basePrice?.price?.price ? offer.basePrice.price.price / 100 : 0,
        stock: offer?.stock ?? 0
      };
    }).filter(p => p.name); // on filtre les items sans nom

    // Reset & import
    await db.collection('products').deleteMany({});
    await db.collection('orders').deleteMany({});
    await db.collection('leclerc_products').deleteMany({});

    await db.collection('products').insertMany(products);
    await db.collection('orders').insertMany(orders);
    await db.collection('leclerc_products').insertMany(leclercProducts);

    console.log('Données importées avec succès');
  } catch (err) {
    console.error(' Erreur pendant l\'importation :', err);
  } finally {
    await client.close();
  }
}

importData();
