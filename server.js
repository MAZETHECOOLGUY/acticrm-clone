import express from 'express';
import cookieParser from 'cookie-parser';
import { auth } from './routes/auth.js';
import { leads } from './routes/leads.js';
import { misc } from './routes/misc.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

app.use('/api/auth', auth);
app.use('/api/leads', leads);
app.use('/api', misc);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'server error' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`acticrm-clone listening on http://localhost:${port}`));
