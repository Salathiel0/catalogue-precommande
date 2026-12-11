// Bouton mode clair / sombre
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { t } from '../../texts';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="btn btn-ghost btn-icon" onClick={toggle} aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')} type="button">
      {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
