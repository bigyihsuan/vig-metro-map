import { createTheme } from "@mui/material/styles";
import { Color } from "./colors";

const theme = createTheme({
    palette: {
        primary: {
            main: Color.ORANGE,
        },
        secondary: {
            main: Color.BLUE,
        },
        error: {
            main: Color.RED,
        },
        warning: {
            main: Color.YELLOW,
        },
        info: {
            main: Color.LIGHT_BLUE,
        },
        success: {
            main: Color.GREEN,
        },
    },
});

export { theme };
