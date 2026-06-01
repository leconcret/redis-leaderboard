const express = require("express");
const redis = require("redis");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

async function startServer() {

    const client = redis.createClient();

    client.on("error", (err) => {
        console.log("Redis error:", err);
    });

    await client.connect();

    console.log("Connecté à Redis");

    app.get("/", (req, res) => {
        res.sendFile(path.join(__dirname, "../client/index.html"));
    });

    // récupération du classement
    async function getLeaderboard() {

        const result = await client.sendCommand([
            "ZREVRANGE",
            "leaderboard",
            "0",
            "9",
            "WITHSCORES"
        ]);

        let classement = [];

        for (let i = 0; i < result.length; i += 2) {

            classement.push({
                joueur: result[i],
                score: result[i + 1]
            });

        }

        return classement;
    }

    io.on("connection", async (socket) => {

        console.log("Un joueur connecté");

        // reset leaderboard
socket.on("reset", async () => {
    await client.sendCommand(["DEL", "leaderboard"]);
    io.emit("leaderboard", []);
});

        // envoyer le classement au joueur connecté
        socket.emit("leaderboard", await getLeaderboard());

        // réception d'un score
        socket.on("score", async (data) => {

            const joueur = data.joueur.toUpperCase();
            const score = parseInt(data.score);

            await client.sendCommand([
                "ZADD",
                "leaderboard",
                score.toString(),
                joueur
            ]);

            const classement = await getLeaderboard();

            // envoyer à tous les navigateurs
            io.emit("leaderboard", classement);

        });

    });

    server.listen(3000, () => {
        console.log("Serveur démarré sur http://localhost:3000");
    });

}

startServer();