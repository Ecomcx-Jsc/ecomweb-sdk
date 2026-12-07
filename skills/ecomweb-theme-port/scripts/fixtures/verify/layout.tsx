import { HeaderGoc } from "./components/HeaderGoc";
import { HeaderCms } from "./components/HeaderCms";

export default function Layout({ children }) {
  return <><HeaderGoc />{children}</>;
}
