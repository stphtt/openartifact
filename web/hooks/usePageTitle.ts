import { useEffect } from 'react';
import { pageTitle } from '../lib/format';

export function usePageTitle(name?: string): void {
	useEffect(() => {
		document.title = pageTitle(name);
	}, [name]);
}
