import * as React from "react";
import { Text, TextInput, type TextInputProps, View } from "react-native";
import { cn } from "@/lib/utils";

export interface MobileInputProps extends TextInputProps {
  label: string;
  helperText?: string;
  errorText?: string | null;
  containerClassName?: string;
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, MobileInputProps>(
  (
    { label, helperText, errorText, containerClassName, className, accessibilityLabel, ...props },
    ref,
  ) => {
    const hasError = Boolean(errorText?.trim());

    return (
      <View className={cn("gap-1.5", containerClassName)}>
        <Text className="text-sm font-semibold text-[#09090B]">{label}</Text>
        <TextInput
          ref={ref}
          accessibilityLabel={accessibilityLabel ?? label}
          placeholderTextColor="#71717A"
          className={cn(
            "min-h-[44px] rounded-lg border bg-white px-3.5 py-2.5 text-base text-[#09090B]",
            hasError ? "border-[#DC2626]" : "border-[#E4E4E7]",
            className,
          )}
          {...props}
        />
        {hasError ? (
          <Text accessibilityRole="alert" className="text-xs font-medium text-[#991B1B]">
            {errorText}
          </Text>
        ) : helperText ? (
          <Text className="text-xs text-[#52525B]">{helperText}</Text>
        ) : null}
      </View>
    );
  },
);
Input.displayName = "Input";
