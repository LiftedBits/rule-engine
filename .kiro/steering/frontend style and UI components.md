---
inclusion: always
---

# Frontend Style and UI Components

## MUI (Material-UI) Usage

- Use MUI components as the primary UI library for all frontend development
- Import components from `@mui/material` and icons from `@mui/icons-material`
- Prefer MUI's prebuilt components over custom implementations (Button, TextField, Dialog, Card, etc.)

## Theming

- Support both light and dark themes using MUI's `ThemeProvider`
- Define theme configurations in a centralized theme file
- Use `useTheme()` hook to access theme values when needed
- Leverage MUI's `useMediaQuery` with `prefers-color-scheme` for system theme detection

## Styling Approach

- Avoid inline styles (`style={{}}`) as much as possible
- Use MUI's `sx` prop for component-specific styling that needs theme access
- Use MUI's `styled()` API for reusable styled components
- Leverage the theme's spacing, palette, and typography for consistent design
- Use MUI's `useTheme` hook when dynamic theme values are needed in logic

## Component Best Practices

- Use MUI's `Box`, `Stack`, `Grid`, and `Container` for layout
- Prefer `Typography` component over raw HTML text elements
- Use MUI's form components (TextField, Select, Checkbox, etc.) for form inputs
- Leverage MUI's `Snackbar` and `Alert` for notifications
- Use `CircularProgress` or `LinearProgress` for loading states

## Code Organization

- Keep theme configuration in a dedicated `theme.ts` or `theme/` directory
- Create wrapper components for commonly customized MUI components
- Reuse existing styled components before creating new ones
