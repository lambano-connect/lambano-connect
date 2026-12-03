import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LoadingState } from "@/components/ui/screen-state";
import { useAuthSession } from "@/lib/auth-context";
import { resolveLandingRoute } from "@/lib/role-routing";

export default function IndexGateScreen() {
  const { status, user } = useAuthSession();

  if (status === "loading") {
    return (
      <SafeAreaView className="flex-1 justify-center bg-white px-5">
        <LoadingState label="Chargement de Lambano Connect..." />
      </SafeAreaView>
    );
  }

  return <Redirect href={resolveLandingRoute(user?.role)} />;
}
