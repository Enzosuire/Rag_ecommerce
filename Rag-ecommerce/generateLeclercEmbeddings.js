import { MongoClient } from 'mongodb';
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";
import { Document } from "@langchain/core/documents";
import dotenv from 'dotenv';
import { HuggingFaceInferenceEmbeddings } from '@langchain/community/embeddings/hf';

dotenv.config();

const client = new MongoClient(process.env.MONGODB_URI);
const dbName = process.env.MONGODB_DB;

const embeddings = new HuggingFaceInferenceEmbeddings({
  modelName: 'sentence-transformers/all-MiniLM-L6-v2',
  apiKey: process.env.HUGGINGFACE_API_KEY,
});

async function generateEmbeddings() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const leclercProducts = await db.collection('leclerc_products').find().toArray();

    const vectorCollection = db.collection('leclerc_products_vectors');
    await vectorCollection.deleteMany({}); // reset pour éviter doublons

    for (const product of leclercProducts) {
      const text = `${product.name} ${product.description} ${product.category}`;
      const embedding = await embeddings.embedQuery(text);

      await vectorCollection.insertOne({
        text,
        embedding,
        metadata: {
          id: product.id,
          name: product.name,
          category: product.category,
          price: product.price,
          stock: product.stock,
        },
      });
    }

    console.log(' Embeddings générés et stockés dans `leclerc_products_vectors`');
  } catch (error) {
    console.error('Erreur pendant la génération des embeddings :', error);
  } finally {
    await client.close();
  }
}

generateEmbeddings();




// dotenv.config();

// // Connexion MongoDB
// const client = new MongoClient(process.env.MONGODB_URI);
// await client.connect();
// const db = client.db(process.env.MONGODB_ATLAS_DB_NAME);

// const embeddings = new HuggingFaceInferenceEmbeddings({
//   modelName: 'sentence-transformers/all-MiniLM-L6-v2',
//   apiKey: process.env.HUGGINGFACE_API_KEY,
// });

// // const result = await embeddings.embedQuery("Hello, world!");
// // console.log(result);


// // Vectors index a mettre en place 

// // leclerc_products

// const leclerc_products = db.collection('leclerc_products');
// const leclerc_productsVectorCollection = db.collection('leclerc_products_vectors');

// // Charger les produits
// const products = await leclerc_products.find().toArray();

// // Transformer en documents LangChain
// const leclerc_productsDocuments = products.map((product) => new Document({
// //   pageContent: `${product.name} - ${product.description}`,
// // texte qui sera transformé en vecteurs
//    pageContent:`${product.category}  ${product.description}`,
// //   infos associées au document, mais qui ne sont pas vectorisées.
//   metadata: {
//     id: product.id,
//     name: product.name,
//     category: product.category,
//     price: product.price,
//     stock: product.stock,
//   },
// }));


// // Créer l'index 
// const productVectorStore = new MongoDBAtlasVectorSearch(embeddings, {
//   collection: leclerc_productsVectorCollection,
//   indexName: 'vector_index',
//   textKey: 'text',
//   embeddingKey: 'embedding',
// });

// await productVectorStore.addDocuments(leclerc_productsDocuments);
// console.log(' Produits vectorisés dans leclerc_products');


