export default {
  worker: { format: "es" },
  define: {
    __URL__: JSON.stringify(process.env.AMPLIFY_BACKEND_URL || ""),
    __KEY__: JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || ""),
  },
};
