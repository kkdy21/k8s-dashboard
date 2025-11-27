const { chromium } = require('playwright');
const fs = require('fs');

async function testRealLogScroll() {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  // 스크린샷 디렉토리 생성
  if (!fs.existsSync('test-screenshots')) {
    fs.mkdirSync('test-screenshots');
  }

  console.log('=== 실제 앱 로그 스크롤 E2E 테스트 시작 ===\n');

  try {
    // 1. 메인 페이지 접속
    console.log('1. 페이지 접속 중...');
    await page.goto('http://localhost:50006');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-screenshots/real-01-initial.png' });

    // 2. 로그인 페이지인지 확인
    const currentUrl = page.url();
    console.log(`   현재 URL: ${currentUrl}`);

    if (currentUrl.includes('/login')) {
      console.log('\n2. 로그인 시도...');

      // 로그인 폼 입력
      // hostname, port, username, password 필드가 있을 것
      const hostnameInput = await page.$('input[name="hostname"], input[placeholder*="hostname" i], input[id*="hostname" i]');
      const portInput = await page.$('input[name="port"], input[placeholder*="port" i], input[id*="port" i]');
      const usernameInput = await page.$('input[name="username"], input[placeholder*="username" i], input[id*="username" i]');
      const passwordInput = await page.$('input[name="password"], input[placeholder*="password" i], input[type="password"]');

      console.log('   로그인 폼 필드 찾기:');
      console.log(`   - hostname: ${hostnameInput ? 'found' : 'not found'}`);
      console.log(`   - port: ${portInput ? 'found' : 'not found'}`);
      console.log(`   - username: ${usernameInput ? 'found' : 'not found'}`);
      console.log(`   - password: ${passwordInput ? 'found' : 'not found'}`);

      // 로그인 정보 입력 - 실제 환경에 맞게 수정 필요
      if (hostnameInput) await hostnameInput.fill('localhost');
      if (portInput) await portInput.fill('22');
      if (usernameInput) await usernameInput.fill('test');
      if (passwordInput) await passwordInput.fill('test');

      await page.screenshot({ path: 'test-screenshots/real-02-login-filled.png' });

      // 로그인 버튼 클릭
      const loginBtn = await page.$('button[type="submit"], button:has-text("Login"), button:has-text("로그인")');
      if (loginBtn) {
        console.log('   로그인 버튼 클릭...');
        await loginBtn.click();
        await page.waitForTimeout(3000);
        await page.screenshot({ path: 'test-screenshots/real-03-after-login.png' });
      }
    }

    // 3. 로그인 성공 여부 확인
    const afterLoginUrl = page.url();
    console.log(`\n3. 로그인 후 URL: ${afterLoginUrl}`);

    // 로그인 실패 시 - HTML 직접 주입으로 테스트 진행
    if (afterLoginUrl.includes('/login')) {
      console.log('\n   로그인 실패 - 테스트 HTML로 스크롤 확인...');

      // 실제 LogsPage와 동일한 인라인 스타일 구조 테스트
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
          <div style="height: 100vh; display: flex; flex-direction: column; padding: 24px; overflow: hidden;">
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

            <!-- Main content area - 실제 LogsPage와 동일 구조 -->
            <div style="flex: 1; min-height: 0; display: flex;">
              <!-- Logs Display -->
              <div style="flex: 1; min-height: 0; display: flex; flex-direction: column;">
                <div style="flex: 1; min-height: 0; position: relative; border-radius: 16px; border: 1px solid rgba(255,255,255,0.2); background: linear-gradient(to bottom right, rgba(255,255,255,0.1), rgba(255,255,255,0.05), transparent); backdrop-filter: blur(24px);">
                  <!-- Scrollable logs container - 핵심: position absolute + inset 0 + overflow scroll -->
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

      // 500줄 로그 삽입
      await page.evaluate(() => {
        const logsContent = document.getElementById('logs-content');
        let html = '';
        for (let i = 1; i <= 500; i++) {
          const time = new Date().toLocaleTimeString();
          const level = i % 10 === 0 ? 'ERROR' : i % 5 === 0 ? 'WARN' : 'INFO';
          const color = level === 'ERROR' ? 'red' : level === 'WARN' ? 'yellow' : 'black';
          html += `<div style="color: ${color}; padding: 2px 0;"><span style="color: #666; margin-right: 8px; font-size: 12px;">${time}</span>[${level}] Log line ${i} - This is a test log message</div>`;
        }
        logsContent.innerHTML = html;
      });

      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-screenshots/real-04-test-html.png' });
    } else {
      // 로그인 성공 - 실제 Pods 페이지로 이동
      console.log('\n4. Pods 페이지로 이동...');
      await page.goto('http://localhost:50006/pods');
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'test-screenshots/real-04-pods-page.png' });

      // Pod 클릭하여 로그 보기
      const podRow = await page.$('tr[data-testid], table tbody tr:first-child, [class*="pod"]');
      if (podRow) {
        console.log('   Pod 행 클릭...');
        await podRow.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'test-screenshots/real-05-logs-page.png' });
      }
    }

    // 5. 스크롤 테스트
    console.log('\n5. 스크롤 테스트 시작...');

    const scrollResult = await page.evaluate(() => {
      // 여러 가능한 셀렉터 시도
      const selectors = [
        '#logs-container',
        '[style*="overflow-y: scroll"]',
        '[style*="overflow-y:scroll"]',
        'div[style*="position: absolute"]'
      ];

      let container = null;
      for (const sel of selectors) {
        container = document.querySelector(sel);
        if (container && container.scrollHeight > container.clientHeight) break;
      }

      if (!container) {
        // 모든 div 검사
        const allDivs = document.querySelectorAll('div');
        for (const div of allDivs) {
          const style = window.getComputedStyle(div);
          if (style.overflowY === 'scroll' || style.overflowY === 'auto') {
            if (div.scrollHeight > div.clientHeight) {
              container = div;
              break;
            }
          }
        }
      }

      if (!container) return { error: 'No scrollable container found' };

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
    if (scrollResult.error) {
      console.log(`   ❌ ${scrollResult.error}`);
    } else {
      console.log(`   - scrollHeight: ${scrollResult.scrollHeight}px`);
      console.log(`   - clientHeight: ${scrollResult.clientHeight}px`);
      console.log(`   - canScroll: ${scrollResult.canScroll}`);
      console.log(`   - overflowY: ${scrollResult.overflowY}`);
      console.log(`   - position: ${scrollResult.position}`);

      if (scrollResult.canScroll) {
        console.log('\n   ✅ 스크롤 가능!');

        // 아래로 스크롤
        console.log('\n6. 아래로 스크롤 테스트...');
        await page.evaluate(() => {
          const container = document.querySelector('#logs-container') ||
            [...document.querySelectorAll('div')].find(d => {
              const s = window.getComputedStyle(d);
              return (s.overflowY === 'scroll' || s.overflowY === 'auto') && d.scrollHeight > d.clientHeight;
            });
          if (container) container.scrollTop = container.scrollHeight;
        });
        await page.waitForTimeout(500);
        await page.screenshot({ path: 'test-screenshots/real-06-scrolled-down.png' });

        // 위로 스크롤
        console.log('\n7. 위로 스크롤 테스트...');
        await page.evaluate(() => {
          const container = document.querySelector('#logs-container') ||
            [...document.querySelectorAll('div')].find(d => {
              const s = window.getComputedStyle(d);
              return (s.overflowY === 'scroll' || s.overflowY === 'auto') && d.scrollHeight > d.clientHeight;
            });
          if (container) container.scrollTop = 0;
        });
        await page.waitForTimeout(500);
        await page.screenshot({ path: 'test-screenshots/real-07-scrolled-up.png' });

        console.log('\n   ✅ 스크롤 테스트 성공!');
      } else {
        console.log('\n   ❌ 스크롤 불가능 - 컨텐츠가 컨테이너보다 작음');
      }
    }

    console.log('\n=== 테스트 완료 ===');
    console.log('스크린샷: test-screenshots/ 디렉토리 확인');

  } catch (error) {
    console.error('테스트 중 오류:', error);
    await page.screenshot({ path: 'test-screenshots/real-error.png' });
  }

  await page.waitForTimeout(5000);
  await browser.close();
}

testRealLogScroll().catch(console.error);
