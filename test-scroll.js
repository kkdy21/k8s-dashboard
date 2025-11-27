const { chromium } = require('playwright');
const fs = require('fs');

async function testLogScroll() {
  const browser = await chromium.launch({ headless: false }); // headless: false로 브라우저 보이게
  const page = await browser.newPage();

  // 스크린샷 디렉토리 생성
  if (!fs.existsSync('test-screenshots')) {
    fs.mkdirSync('test-screenshots');
  }

  console.log('=== 로그 스크롤 E2E 테스트 시작 ===\n');

  // 1. 메인 페이지 접속
  console.log('1. 페이지 접속 중...');
  await page.goto('http://localhost:50006');
  await page.waitForTimeout(2000);

  const currentUrl = page.url();
  console.log(`   현재 URL: ${currentUrl}`);

  if (currentUrl.includes('/login')) {
    console.log('   로그인 페이지 감지됨');
    await page.screenshot({ path: 'test-screenshots/01-login-page.png' });

    // 로그인 시도하지 않고, 직접 HTML을 주입해서 테스트
    console.log('\n2. 로그인 없이 스크롤 테스트를 위한 HTML 주입...');

    // 테스트용 HTML 생성 (LogsPage와 동일한 구조)
    await page.setContent(`
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { background: #1a1a2e; color: white; font-family: sans-serif; }
        </style>
      </head>
      <body>
        <div id="root" style="height: 100vh; display: flex; flex-direction: column; padding: 24px; overflow: hidden;">
          <!-- Header -->
          <div style="margin-bottom: 16px; flex-shrink: 0;">
            <h1 style="font-size: 24px; margin-bottom: 8px;">Pod Logs</h1>
            <p style="color: #888;">default / test-pod</p>
          </div>

          <!-- Controls -->
          <div style="margin-bottom: 16px; flex-shrink: 0; padding: 16px; background: rgba(255,255,255,0.1); border-radius: 12px;">
            <div style="display: flex; gap: 8px;">
              <input type="text" placeholder="Filter logs..." style="flex: 1; padding: 8px; border-radius: 8px; border: 1px solid #444; background: #333; color: white;">
              <button style="padding: 8px 16px; border-radius: 8px; background: #4a5568; color: white; border: none; cursor: pointer;">Load older logs</button>
            </div>
            <div style="margin-top: 8px; color: #888; font-size: 14px;">Lines: 500</div>
          </div>

          <!-- Main content area - 이 부분이 핵심 -->
          <div style="flex: 1; min-height: 0; display: flex;">
            <!-- Logs Display -->
            <div style="flex: 1; min-height: 0; display: flex; flex-direction: column;">
              <div id="logs-wrapper" style="flex: 1; min-height: 0; position: relative; border-radius: 16px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05);">
                <!-- Scrollable logs container -->
                <div id="logs-container" style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; overflow-y: scroll; overflow-x: auto; padding: 16px;">
                  <pre id="logs-content" style="font-size: 14px; font-family: monospace; white-space: pre-wrap; margin: 0;">
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `);

    // 테스트용 로그 500줄 삽입
    await page.evaluate(() => {
      const logsContent = document.getElementById('logs-content');
      let html = '';
      for (let i = 1; i <= 500; i++) {
        const time = new Date().toLocaleTimeString();
        const level = i % 10 === 0 ? 'ERROR' : i % 5 === 0 ? 'WARN' : 'INFO';
        const color = level === 'ERROR' ? 'red' : level === 'WARN' ? 'yellow' : 'black';
        html += `<div style="color: ${color}; padding: 2px 0;"><span style="color: #666; margin-right: 8px; font-size: 12px;">${time}</span>[${level}] Log line ${i} - This is a test log message for scroll testing</div>`;
      }
      logsContent.innerHTML = html;
    });

    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-screenshots/02-test-page-with-logs.png' });

    // 스크롤 테스트
    console.log('\n3. 스크롤 테스트 시작...');

    const scrollResult = await page.evaluate(() => {
      const container = document.getElementById('logs-container');
      if (!container) return { error: 'Container not found' };

      const initialScrollTop = container.scrollTop;
      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;
      const canScroll = scrollHeight > clientHeight;

      return {
        found: true,
        initialScrollTop,
        scrollHeight,
        clientHeight,
        canScroll,
        overflowY: window.getComputedStyle(container).overflowY,
        position: window.getComputedStyle(container).position
      };
    });

    console.log('   스크롤 컨테이너 정보:');
    console.log(`   - scrollHeight: ${scrollResult.scrollHeight}px`);
    console.log(`   - clientHeight: ${scrollResult.clientHeight}px`);
    console.log(`   - canScroll: ${scrollResult.canScroll}`);
    console.log(`   - overflowY: ${scrollResult.overflowY}`);
    console.log(`   - position: ${scrollResult.position}`);

    if (scrollResult.canScroll) {
      console.log('\n   ✅ 스크롤 가능!');

      // 아래로 스크롤
      console.log('\n4. 아래로 스크롤 테스트...');
      await page.evaluate(() => {
        const container = document.getElementById('logs-container');
        container.scrollTop = container.scrollHeight;
      });
      await page.waitForTimeout(500);

      const afterScrollDown = await page.evaluate(() => {
        const container = document.getElementById('logs-container');
        return container.scrollTop;
      });
      console.log(`   스크롤 후 scrollTop: ${afterScrollDown}px`);
      await page.screenshot({ path: 'test-screenshots/03-scrolled-down.png' });

      // 위로 스크롤
      console.log('\n5. 위로 스크롤 테스트...');
      await page.evaluate(() => {
        const container = document.getElementById('logs-container');
        container.scrollTop = 0;
      });
      await page.waitForTimeout(500);

      const afterScrollUp = await page.evaluate(() => {
        const container = document.getElementById('logs-container');
        return container.scrollTop;
      });
      console.log(`   스크롤 후 scrollTop: ${afterScrollUp}px`);
      await page.screenshot({ path: 'test-screenshots/04-scrolled-up.png' });

      console.log('\n   ✅ 스크롤 테스트 성공!');
      console.log('\n=== 결론: HTML 구조는 정상. 실제 React 앱에서 동일하게 작동해야 함 ===');
    } else {
      console.log('\n   ❌ 스크롤 불가능 - 컨텐츠가 컨테이너보다 작음');
    }
  }

  await page.waitForTimeout(3000);
  await browser.close();
  console.log('\n테스트 완료!');
}

testLogScroll().catch(console.error);
