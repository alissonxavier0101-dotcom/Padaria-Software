import '@ant-design/compatible';
import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

dayjs.locale('pt-br');

createRoot(document.getElementById('root')!).render(<App />);