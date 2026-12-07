import { getMenu } from "@ecomcx/ecomweb-theme-sdk";

export async function HeaderCms() {
  const menu = await getMenu("primary");
  return <nav>{menu?.items.map((item) => <a href={item.url}>{item.title}</a>)}</nav>;
}
