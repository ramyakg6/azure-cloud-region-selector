# Azure Region Selector

A web app that recommends the best Azure region for a service using:

- **Price**: live data from the public [Azure Retail Prices API](https://learn.microsoft.com/rest/api/cost-management/retail-prices/azure-retail-prices)
- **Latency**: estimated round-trip time from the user's city (great-circle distance, 200 km/ms in fibre, 1.6x route factor, 5 ms overhead)
- **Compliance**: data-residency rules (India, EU, UK, US, Canada, Asia-Pacific), either *required* (filter) or *preferred* (score)


`score = wp*priceScore + wl*latencyScore + wc*complianceFit` (weights normalised; price and latency min-max normalised across candidate regions).

## Run locally
```bash
npm install
npm start          # http://localhost:3000
npm test
```
Check the price API yourself:
```bash
curl "https://prices.azure.com/api/retail/prices?currencyCode=USD&\$filter=serviceName eq 'Virtual Machines' and armSkuName eq 'Standard_B2s' and priceType eq 'Consumption'"
```

## Deploy to Azure (student subscription)
1. Push this folder to a new GitHub repo (branch `main`).
2. Azure Portal > **Create a resource > Web App**: Publish *Code*, Runtime *Node 20 LTS*, OS *Linux*, plan **Free F1** (or B1).
   Student subscriptions often restrict regions: if one is rejected, pick another (e.g. Central India, South India, Southeast Asia).
3. Web App > **Overview > Get publish profile** (download). In GitHub: *Settings > Secrets and variables > Actions > New repository secret* named `AZURE_WEBAPP_PUBLISH_PROFILE`, paste the file contents.
   (If the option is greyed out: Web App > Configuration > General settings > turn **SCM Basic Auth Publishing Credentials** on.)
4. Edit `AZURE_WEBAPP_NAME` in `.github/workflows/azure-deploy.yml` to your app name, commit, push.
5. GitHub **Actions** tab: *build-test* then *deploy* run on every push to `main`. Open `https://<app-name>.azurewebsites.net`.

## Structure
```
server.js            Express API + static hosting
lib/prices.js        Retail Prices API client (paging, filtering, 1 h cache)
lib/regions.js       Region catalogue, residency rules, origin cities
lib/latency.js       Distance-based latency estimate
lib/scoring.js       Weighted ranking
lib/recommend.js     Glue: prices + latency + compliance -> ranked list
public/              Frontend (HTML/CSS/JS)
test/                Unit tests (node:test)
.github/workflows/   CI/CD to Azure App Service
```
