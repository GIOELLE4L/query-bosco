# SQL Practice

Palestra locale per esercitarsi su SQL e basi di dati, con esercizi guidati, casi investigativi e generazione assistita di tracce.

## Requisiti e avvio

Serve Python 3.10 o successivo. Non sono necessarie librerie esterne, npm o una compilazione.

```bash
python3 server.py
```

Apri poi [http://127.0.0.1:8765](http://127.0.0.1:8765). Il server ascolta solo sul computer locale. Al primo avvio crea i database di esempio e il file dei progressi.

## Funzioni

- **Esercizi:** SQL e teoria, suddivisi per argomento, con editor, risultati, soluzioni e indizi.
- **Casi SQL:** rompicapi investigativi da risolvere interrogando tabelle.
- **Ricerca AI:** ricerca nel catalogo e generazione di esercizi originali a partire dagli argomenti selezionati e dal testo libero.
- **Database:** creazione di database e tabelle e importazione di CSV.
- **Progressi:** gli esercizi e i casi completati alimentano una riserva condivisa di indizi.
- **Tema:** interfaccia chiara e scura.

## Configurare una propria API AI

La chiave non è inclusa nel progetto e non va aggiunta ai file da pubblicare. Al primo uso, o per cambiare provider, esegui dal terminale nella cartella `trainer`:

```bash
python3 server.py --configure-ai
```

Inserisci l’URL base dell’API e poi la tua chiave quando richiesto. La chiave non viene mostrata mentre la digiti. Il programma prova subito `GET /models`; salva la configurazione solo se l’endpoint risponde correttamente. Per avviare o riavviare il sito:

```bash
python3 server.py
```

Il progetto usa il formato **OpenAI-compatible**: l’API deve esporre `GET <URL-base>/models` con gli identificativi in `data[].id` e `POST <URL-base>/chat/completions` con risposta in `choices[0].message.content`. L’applicazione prova i modelli disponibili uno alla volta e continua se uno fallisce o restituisce testo vuoto. Questo formato è supportato da OpenAI, Gemini tramite il suo endpoint compatibile e diversi server locali; non equivale a supportare ogni API proprietaria senza adattamenti.

Esempi di URL base:

- OpenAI: `https://api.openai.com/v1`
- Gemini compatibile: `https://generativelanguage.googleapis.com/v1beta/openai`
- Ollama locale: `http://localhost:11434/v1`

La configurazione viene salvata in `.ai-config.json`, escluso da Git tramite `.gitignore`, con permessi limitati all’utente sul sistema locale. È una protezione dai commit accidentali, non cifratura: chi ha accesso al tuo account del computer può leggere il file. In alternativa si può copiare `.env.example` in `.env` e sostituire `INSERIRE_CHIAVE_API` con la propria chiave; `.env` è escluso da Git. Per ambienti automatizzati si possono usare le variabili `AI_API_BASE_URL` e `AI_API_KEY`.

Quando usi la ricerca AI, il server invia al provider il testo della richiesta, alcuni esempi di tracce e lo schema del database selezionato. Non invia i record delle tabelle. La ricerca locale nel catalogo continua a funzionare anche senza API configurata.

## Dati e database

`data/exercises.json` contiene categorie, esercizi e casi SQL. `server.py` crea tre database didattici nella cartella `databases/` al primo avvio: `film`, `libri` e `detective`. I database sono rigenerabili e non sono necessari nel repository. Il catalogo iniziale comprende esercizi SQL e teorici su query, algebra relazionale, chiavi, normalizzazione, piani, progettazione e transazioni.

Le bozze create dall’AI vengono salvate in `data/user_exercises.json`; avanzamento e indizi sono in `data/progress.json`. Entrambi sono esclusi da Git per mantenere separati i dati personali dal progetto pubblico.

Per aggiungere esercizi curati, modifica `data/exercises.json`. Il formato è JSON standard, quindi non inserire commenti nel file: JSON non ammette commenti.

## Verifica delle query

Le query vengono eseguite localmente su SQLite in sola lettura, con limite di una istruzione, 500 righe e timeout. La funzione SQL `YEAR(data)` è disponibile per gli esercizi che la usano. Il confronto con la soluzione di riferimento ignora l’ordine delle righe, salvo esercizi marcati con `"ordered": true`; non è un dimostratore generale di equivalenza SQL.

Le risposte teoriche non hanno un’unica forma confrontabile automaticamente: il sito registra l’autovalutazione dopo che lo studente ha inserito il proprio ragionamento.

## Struttura dei file

- `server.py`: server HTTP locale, database SQLite, API applicativa e adapter AI.
- `index.html`: struttura delle schermate e dei controlli.
- `styles.css`: tema, layout e componenti dell’interfaccia.
- `app.js`: navigazione, editor SQL, ricerca, progressi e comunicazione col server.
- `data/exercises.json`: catalogo delle tracce.
- `databases/`: database di pratica generati all’avvio.

Le funzioni principali nei file sorgente hanno commenti che descrivono il loro ruolo. I file JSON e SQLite sono dati, non codice: il formato JSON non consente commenti e i database sono binari.
