import { STACK_SCREEN_OPTIONS } from "@/features/navigation/stackOptions";
import { Stack } from "expo-router";

export default function AuthLayout() {
  return (
    <Stack screenOptions={STACK_SCREEN_OPTIONS}>
      <Stack.Screen name="walkthrough" />
      <Stack.Screen name="signin" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="onboarding" />
    </Stack>
  );
}