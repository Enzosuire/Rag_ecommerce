import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";
import { Document } from "@langchain/core/documents";
import { HuggingFaceInferenceEmbeddings } from "@langchain/community/embeddings/hf";


dotenv.config();

// Connexion MongoDB
const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_ATLAS_DB_NAME);

const embeddings = new HuggingFaceInferenceEmbeddings({
  modelName: 'sentence-transformers/all-MiniLM-L6-v2',
  apiKey: process.env.HUGGINGFACE_API_KEY,
});

// const result = await embeddings.embedQuery("Hello, world!");
// console.log(result);


// Vectors index a mettre en place 

// PRODUCTS

const productsCollection = db.collection('products');
const productsVectorCollection = db.collection('products_vectors');

// Charger les produits
const products = await productsCollection.find().toArray();

// Transformer en documents LangChain
const productDocuments = products.map((product) => new Document({
//   pageContent: `${product.name} - ${product.description}`,
// texte qui sera transformé en vecteurs
   pageContent:`${product.category}  ${product.description}`,
//   infos associées au document, mais qui ne sont pas vectorisées.
  metadata: {
    id: product.id,
    name: product.name,
    description: product.description,
    category: product.category,
    price: product.price,
    stock: product.stock,
  }
}));


// Créer l'index 
const productVectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection: productsVectorCollection,
  indexName: 'vector_index',
  textKey: 'text',
  embeddingKey: 'embedding',
});

await productVectorStore.addDocuments(productDocuments);
console.log(' Produits vectorisés dans products_vectors');


// ORDERS 

const ordersCollection = db.collection('orders');
const ordersVectorCollection = db.collection('orders_vectors');


const orders = await ordersCollection.find().toArray();

// Transformer les commandes en documents
// const orderDocuments = orders.map((order) => {
//   const summary = `Commande du ${order.date} pour un total de ${order.total}€ avec ${order.products.length} produit(s).`;
//   return new Document({
//     pageContent: summary,
//     metadata: {
//       id: order.id,
//       userId: order.userId,
//       total: order.total,
//       date: order.date,
//     }
//   });
// });
const orderDocuments = orders.map((order) => new Document({
    //   pageContent: order.date,
      pageContent:`${order.date} ${order.total}`,
      metadata: {
        id: order.id,
        userId: order.userId,
        total: order.total,
        products : order.products ,
        date: order.date,
      }
    }));

// Créer l'index vectoriel des commandes
const orderVectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection: ordersVectorCollection,
  indexName: 'vector_index',
  textKey: 'text',
  embeddingKey: 'embedding',
});

await orderVectorStore.addDocuments(orderDocuments);
console.log('Orders vectorisées dans orders_vectors');






