import { COLORS } from "@lambano/shared";
import { Tabs } from "expo-router";
import { Text } from "react-native";

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return (
    <Text className={focused ? "text-base font-bold text-[#A00F48]" : "text-base text-[#52525B]"}>
      {glyph}
    </Text>
  );
}

export default function ClientTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: "#52525B",
        tabBarStyle: {
          minHeight: 60,
          borderTopColor: COLORS.border,
          backgroundColor: COLORS.white,
          paddingBottom: 6,
          paddingTop: 4,
        },
        tabBarItemStyle: {
          minHeight: 48,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarAccessibilityLabel: "Accueil",
          tabBarIcon: ({ focused }) => <TabIcon glyph="🏠" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="boutique"
        options={{
          title: "Boutique",
          tabBarAccessibilityLabel: "Boutique",
          tabBarIcon: ({ focused }) => <TabIcon glyph="🛍️" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="commandes"
        options={{
          title: "Commandes",
          tabBarAccessibilityLabel: "Mes commandes",
          tabBarIcon: ({ focused }) => <TabIcon glyph="📦" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifs",
          tabBarAccessibilityLabel: "Notifications",
          tabBarIcon: ({ focused }) => <TabIcon glyph="🔔" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: "Profil",
          tabBarAccessibilityLabel: "Profil",
          tabBarIcon: ({ focused }) => <TabIcon glyph="👤" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
