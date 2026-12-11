import { Theme } from '@astryxdesign/core/theme';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { themes } from '../astryx-themes';
import { readThemeMode, writeThemeMode, type ThemeMode } from '../lib/storage';

type Ctx = { mode: ThemeMode; setMode(m: ThemeMode): void };
const ThemeModeContext = createContext<Ctx | null>(null);

export function ThemeModeProvider({ children }: { children: ReactNode }) {
	const [mode, setModeState] = useState<ThemeMode>(readThemeMode);
	const setMode = useCallback((m: ThemeMode) => {
		setModeState(m);
		writeThemeMode(m);
	}, []);
	const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);
	return (
		<ThemeModeContext.Provider value={value}>
			<Theme theme={themes.neutral} mode={mode}>
				{children}
			</Theme>
		</ThemeModeContext.Provider>
	);
}

// oxlint-disable-next-line react/only-export-components
export function useThemeMode(): Ctx {
	const ctx = useContext(ThemeModeContext);
	if (!ctx) throw new Error('useThemeMode outside ThemeModeProvider');
	return ctx;
}
