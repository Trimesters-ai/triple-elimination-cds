import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "Perinatal Triple Elimination",
  version: packageJson.version,
  copyright: `© ${currentYear}, Trimesters AI.`,
  meta: {
    title: "Perinatal Triple Elimination Clinical Decision Support",
    description:
      "Decision support for congenital syphilis, perinatal HIV, and perinatal hepatitis B. This tool does not replace licensed provider judgment and does not prescribe.",
  },
};
