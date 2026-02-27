# Utilise une image officielle de Node.js
FROM node:18

# Crée un répertoire de travail
WORKDIR /app

# Copie les fichiers package.json et package-lock.json
COPY package*.json ./

# Installe les dépendances
RUN npm install

# Copie tout le reste du projet
COPY . .

# Expose le port de l'application
EXPOSE 3000

# Lance l'application
CMD ["npm", "start"]

