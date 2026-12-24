import { createTheme } from "@mui/material/styles";
import { Color } from "./constants/colors";

const theme = createTheme({
    palette: {
        primary: {
            main: Color.BLUE,
            contrastText: Color.WHITE,
        },
        secondary: {
            main: Color.ORANGE,
            contrastText: Color.WHITE,
        },
        error: {
            main: Color.RED,
            contrastText: Color.WHITE,
        },
        warning: {
            main: Color.YELLOW,
            contrastText: Color.BLACK,
        },
        info: {
            main: Color.LIGHT_BLUE,
            contrastText: Color.BLACK,
        },
        success: {
            main: Color.GREEN,
            contrastText: Color.WHITE,
        },
    },
});

export { theme };
