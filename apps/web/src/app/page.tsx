import { HomeView } from "@/features/home/HomeView";
import { isDesignLabEnabled } from "@/lib/env";

export default function HomePage() {
  return <HomeView showDesignLabLink={isDesignLabEnabled()} />;
}
