export const serviceUrl = (hostname: string): string =>
  hostname === "localhost"
    ? "http://localhost:8080/spring-api"
    : `https://${hostname}/spring-api`;
