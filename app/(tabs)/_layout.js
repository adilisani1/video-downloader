import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { COLORS } from '../../constants/theme';

const tabIcon =
  (name, activeName) =>
  ({ color, size, focused }) => <Ionicons name={focused ? activeName : name} size={size} color={color} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: { backgroundColor: COLORS.surface, borderTopColor: COLORS.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen
        name="downloads"
        options={{ title: 'Downloads', tabBarIcon: tabIcon('download-outline', 'download') }}
      />
      <Tabs.Screen name="files" options={{ title: 'Files', tabBarIcon: tabIcon('folder-outline', 'folder') }} />
    </Tabs>
  );
}
