import puppeteer from "puppeteer";
import fs from "fs";
import { createObjectCsvWriter } from "csv-writer";

const query = `site:instagram.com -inurl:/p/ -inurl:/reel/ -inurl:/tv/ ".gmail.com" ("luxury" OR "uae" OR "real estate" OR "housing" OR "property")`;

(async () => {
  const browser = await puppeteer.launch({ headless: false }); // visible so you can solve captcha
  const page = await browser.newPage();

  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  await page.goto(searchUrl, { waitUntil: "networkidle2" });

  console.log("⚠️ If CAPTCHA appears, please solve it manually in the browser...");
  console.log("⏳ Waiting until search results are visible...");

  // Wait until results load after captcha is solved
  await page.waitForSelector("div#search", { timeout: 0 });

  // Setup CSV writer (append mode)
  const csvWriter = createObjectCsvWriter({
    path: "instagram_results.csv",
    header: [
      { id: "link", title: "Link" },
      { id: "snippet", title: "Snippet" }
    ],
    append: fs.existsSync("instagram_results.csv") // don't overwrite if file exists
  });

  let pageNum = 1;

  while (true) {
    console.log(`📄 Scraping page ${pageNum}...`);

    // Extract search results
    const data = await page.evaluate(() => {
      const items = [];
      document.querySelectorAll("div#search .tF2Cxc").forEach(el => {
        const link = el.querySelector("a")?.href || "";
        const snippet = el.querySelector(".VwiC3b")?.innerText || "";
        if (link) {
          items.push({ link, snippet });
        }
      });
      return items;
    });

    if (data.length > 0) {
      await csvWriter.writeRecords(data);
      console.log(`✅ Saved ${data.length} results from page ${pageNum}`);
    } else {
      console.log(`⚠️ No results found on page ${pageNum}`);
    }

    // Check if "Next" button exists
    const nextButton = await page.$("a#pnnext");
    if (nextButton) {
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle2" }),
        nextButton.click()
      ]);
      pageNum++;
    } else {
      console.log("🚀 No more pages, scraping finished!");
      break;
    }
  }

  await browser.close();
})();
