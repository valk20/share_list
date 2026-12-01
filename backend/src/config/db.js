import mysql from "mysql2/promise";
import { configDB } from "./config.js";
import { createLogger } from "./logger.js";

const log = createLogger("db");

export const pool = mysql.createPool({
    host: configDB.dbHost,
    port: Number(configDB.dbPort) || 3306,
    user: configDB.dbUser,
    password: configDB.dbPassword,
    database: configDB.dbName,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

// mysql2 gives the pool events; these show how it behaves under load.
// pool.pool is the underlying callback pool that emits them.
pool.pool.on("connection", (connection) => {
    log.debug("New MySQL connection opened", { threadId: connection.threadId });
});
pool.pool.on("enqueue", () => {
    log.warn("All MySQL connections are busy, query is waiting in the queue", {
        connectionLimit: 10,
    });
});

export async function testConnection() {
    try {
        const connection = await pool.getConnection();
        connection.release();
        log.debug("MySQL connection check OK");
        return true;
    } catch (error) {
        log.error("Error connecting to MySQL", {
            host: configDB.dbHost,
            port: Number(configDB.dbPort) || 3306,
            database: configDB.dbName,
            error,
        });
        return false;
    }
}
