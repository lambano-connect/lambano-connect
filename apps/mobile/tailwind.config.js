/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#F2186E",
        "primary-dark": "#A00F48",
        ink: "#09090B",
        muted: "#F4F4F5",
        "muted-foreground": "#52525B",
        border: "#E4E4E7",
        success: "#16A34A",
        warning: "#D97706",
        danger: "#DC2626",
      },
    },
  },
  plugins: [],
};
