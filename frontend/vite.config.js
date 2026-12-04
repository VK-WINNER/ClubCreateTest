const proxy = {
    "^/api/": { target: "http://localhost:12212", changeOrigin: true },
    "^/auth/": { target: "http://localhost:12212", changeOrigin: true },
    "^/socket\\.io/": { target: "http://localhost:12212", ws: true, changeOrigin: true }
};

export default {
    server: {
        allowedHosts: ["kanjclubs.advaitnair.dev"],
        proxy: proxy
    },
    preview: {
        allowedHosts: ["kanjclubs.advaitnair.dev"],
        proxy: proxy
    }
};
