import Pulse from "./Pulse";
import Storage from "./Storage";
import Regions from "./Regions";
import Fiyat from "./Fiyat";
import SignalExplorerClient from "./SignalExplorerClient";

export const dynamic = "force-dynamic";

export default function SignalsPage() {
  return (
    <>
      <Pulse />
      <Fiyat />
      <Regions />
      <Storage />
      <SignalExplorerClient />
    </>
  );
}
