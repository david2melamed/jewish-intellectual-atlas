import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/story.css';
import './styles/atlas.css';

createRoot(document.getElementById('root')!).render(<App />);
