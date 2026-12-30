export default {
  async fetch(): Promise<Response> {
    return new Response("Hello from example-worker");
  },
};
