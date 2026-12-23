# Azure deploy, same shape as Mova

Mova is `healthygultlog-app` in `rg-symptomtracker`, plan `plan-mova-beta`, Linux B1, `DOTNETCORE|10.0`, Azure SQL, and a GitHub Action that builds the Angular app into the API and zip-deploys it. This app uses that same shape. The Azure names are the product, Muay Thai Gym. Kontong is the first gym stored in the database, not the name of the server. The published site is the API plus the Angular app. It does not use the browser demo.

The Grok preview at `muay-camp.apps.grok.bot` stays the demo. Do not point students at it.

## Two builds

| | Demo | Live |
| --- | --- | --- |
| Angular | `npm run build:demo` (`ng serve` is this one) | `npm run build:live` |
| Environment | `client/src/environments/environment.ts` | `client/src/environments/environment.prod.ts` |
| Book | This browser | Azure SQL `sqldb-muaythaigym` |
| Staff | Try as Owner | The Staff link, then the owner email |
| Host | Preview, or your laptop | `muaythaigym-app` |

The GitHub Action runs `build:live`. A push does not replace the preview.

## Names

| | Mova | Muay Thai Gym |
|---|---|---|
| Resource group | `rg-symptomtracker` | `rg-muaythaigym` |
| Plan | `plan-mova-beta` | `plan-muaythaigym` |
| App Service | `healthygultlog-app` | `muaythaigym-app` |
| URL | https://healthygultlog-app.azurewebsites.net | https://muaythaigym-app.azurewebsites.net |
| SQL server | `sql-symptom-tracker-dev` | `sql-muaythaigym` |
| Database | `sqldb-symptom-tracker` | `sqldb-muaythaigym` |
| Region | Poland Central | Poland Central, same as Mova |

Reuse the subscription you already use for Mova (`6fad62f1-1e94-42be-81af-98c4be1fc740`). Give `sp-mova-beta` Contributor on `rg-muaythaigym`, or create `sp-muaythaigym` the same way. Do not reuse Mova's SQL password, JWT key, or database.

`rg-kontong` is already in the portal, with `kontong-app`, `plan-kontong`, and `sql-kontong`. Azure does not rename those. Create the `muaythaigym` names below, then delete the old group.

## 1. Create the resources (once)

Cloud Shell. Pick a SQL admin password and keep it. Do not commit it.

```bash
az account set --subscription 6fad62f1-1e94-42be-81af-98c4be1fc740
RG=rg-muaythaigym
LOC=polandcentral
APP=muaythaigym-app
PLAN=plan-muaythaigym
SQL_SERVER=sql-muaythaigym
SQL_DB=sqldb-muaythaigym
SQL_USER=adam

echo "SQL admin password (8 or more characters, with upper case, lower case, and a number):"
read -s SQL_PASS
echo

az group create -n $RG -l $LOC
az appservice plan create -g $RG -n $PLAN --is-linux --sku B1
az webapp create -g $RG -p $PLAN -n $APP --runtime "DOTNETCORE:10.0"
az webapp update -g $RG -n $APP --https-only true

az sql server create -g $RG -n $SQL_SERVER -l $LOC -u $SQL_USER -p "$SQL_PASS"
az sql db create -g $RG -s $SQL_SERVER -n $SQL_DB --service-objective Basic
az sql server firewall-rule create -g $RG -s $SQL_SERVER -n AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
```

Basic is enough to start. Mova uses a larger dev database. You can scale `sqldb-muaythaigym` later the same way you scale `sqldb-symptom-tracker`.

After the new app and database exist, remove the old names. This deletes `kontong-app`, `plan-kontong`, and `sql-kontong`.

```bash
az group delete -n rg-kontong --yes --no-wait
```

## 2. App settings

```bash
JWT=$(openssl rand -base64 48)
az webapp config appsettings set -g $RG -n $APP --settings \
  ASPNETCORE_ENVIRONMENT=Production \
  Jwt__Key="$JWT" \
  Jwt__Issuer=GymDesk \
  Jwt__Audience=GymDesk \
  Database__Seed=false \
  SeedOwner__Email="adamwegrzyn.it@gmail.com" \
  SeedOwner__Password="ChangeThis1"

az webapp config connection-string set -g $RG -n $APP --connection-string-type SQLAzure \
  --settings prodConnection="Server=tcp:${SQL_SERVER}.database.windows.net,1433;Initial Catalog=${SQL_DB};User ID=${SQL_USER};Password=${SQL_PASS};Encrypt=True;TrustServerCertificate=False;Connection Timeout=90;"
```

The owner password needs at least 6 characters and one digit. `SeedOwner__Email` and `SeedOwner__Password` create that owner if the gym has no owner yet. The first start also creates Kontong Muay Thai, the packages, and the four rooms. It does not create demo students. After you have logged in, delete those two settings:

```bash
az webapp config appsettings delete -g rg-muaythaigym -n muaythaigym-app --setting-names SeedOwner__Email SeedOwner__Password
```

The password you chose stays on that owner account until you change it in Gym settings. Do not leave it in App Settings after the first login. Another owner can be added from the same screen.

## 3. GitHub, same as Mova

Mova deploys from GitHub Actions on `Adam-Wegrzyn/FodmapLog`, branch `master`. This app uses the same kind of workflow, on branch `main`, file `.github/workflows/main_muaythaigym-app.yml`.

The GitHub repo is [Adam-Wegrzyn/MuayThaiGym](https://github.com/Adam-Wegrzyn/MuayThaiGym). Push `main` to it. Add the secret on that repo (Settings → Secrets and variables → Actions → `AZURE_CREDENTIALS`). A push to `main` then builds the Angular app into `src/GymDesk.Api/wwwroot`, applies EF migrations, and deploys `muaythaigym-app`. The API also runs `Database.Migrate()` on startup.

Secret, same shape as Mova's `AZURE_CREDENTIALS`:

```json
{
  "clientId": "<AZURE_CLIENT_ID>",
  "clientSecret": "<AZURE_CLIENT_SECRET>",
  "subscriptionId": "6fad62f1-1e94-42be-81af-98c4be1fc740",
  "tenantId": "4f6b0b9d-3d4c-4ae3-9c09-f96c12200d58"
}
```

The service principal needs Contributor on `rg-muaythaigym`. If you reuse `sp-mova-beta`, add that role. It currently only covers `rg-symptomtracker`.

```bash
az role assignment create \
  --assignee <AZURE_CLIENT_ID> \
  --role Contributor \
  --scope /subscriptions/6fad62f1-1e94-42be-81af-98c4be1fc740/resourceGroups/rg-muaythaigym
```

Optional: `SQL_PROD_CONNECTION` if you do not want the job to read `prodConnection` from the web app.

## 4. What you do after the first deploy

1. Open https://muaythaigym-app.azurewebsites.net and sign in with the owner email.
2. In Gym settings, set the real phone, LINE, and PromptPay. The database starts with those empty.
3. The live page starts with the same Kontong and room photos as the demo. Replace any of them from the gym page editor.
4. Add the trainers. The live database does not include the demo coaches or the demo students.

## Local database

Development still uses Docker SQL and `Database:Seed=true` (demo data, password `muay123`). Production never turns that seed on.

```bash
dotnet ef database update --project src/GymDesk.Infrastructure --startup-project src/GymDesk.Api
```
