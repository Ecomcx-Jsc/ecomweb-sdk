import net from "node:net";

export const DEFAULT_ENV_PORT = 8080;

/** Thử mở cổng TCP trên cả hai họ địa chỉ rồi đóng ngay. */
export async function probePort(port) {
  const bind = (host) => new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", ({ code }) => resolve(code));
    server.listen({ port, host, ipv6Only: host === "::", exclusive: true }, () => server.close(() => resolve(null)));
  });
  const [ipv4, ipv6] = await Promise.all([bind("0.0.0.0"), bind("::")]);
  if ([ipv4, ipv6].includes("EADDRINUSE")) return "busy";
  if (ipv4 === null && [null, "EAFNOSUPPORT", "EADDRNOTAVAIL", "EPROTONOSUPPORT"].includes(ipv6)) return "free";
  return "unknown";
}
