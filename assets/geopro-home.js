if (!customElements.get('geopro-home')) {
  customElements.define('geopro-home', class extends HTMLElement {
    connectedCallback() {
      this.events = new AbortController();
      const options = { signal: this.events.signal };
      const header = this.querySelector('.gp-nav');
      const toggle = header.querySelector('.gp-toggle');
      const setMenu = (open) => {
        header.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
      };

      document.addEventListener('click', (event) => {
        if (toggle.contains(event.target)) {
          setMenu(!header.classList.contains('is-open'));
        } else {
          setMenu(false);
        }
      }, options);
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && header.classList.contains('is-open')) {
          setMenu(false);
          toggle.focus();
        }
      }, options);
      header.addEventListener('focusout', (event) => {
        if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
      }, options);

      this.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-demo]');
        if (trigger && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          const dialog = this.querySelector('#gp-preview-' + trigger.dataset.demo);
          if (!dialog?.showModal) return;
          event.preventDefault();
          dialog.showModal();
          this.showStep(dialog, 'initial');
        }
        const choice = event.target.closest('[data-choice]');
        if (choice) this.showStep(choice.closest('dialog'), choice.dataset.choice);
        const metric = event.target.closest('[data-metric]');
        if (metric) this.updateChart(metric.dataset.metric);
        if (event.target.matches('dialog')) {
          const rect = event.target.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right ||
              event.clientY < rect.top || event.clientY > rect.bottom) event.target.close();
        }
      }, options);

      this.querySelectorAll('dialog').forEach(dialog => {
        dialog.addEventListener('close', () => clearTimeout(this.redirectTimer), options);
      });
      this.addEventListener('shopify:block:select', event => {
        if (event.target.matches('details')) event.target.open = true;
      }, options);
      this.updateChart('redirect');

      if ('IntersectionObserver' in window) {
        this.observer = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            this.observer.unobserve(entry.target);
          });
        }, { threshold: .08 });
        this.querySelectorAll('[data-reveal]').forEach(item => this.observer.observe(item));
      }
    }

    disconnectedCallback() {
      this.events.abort();
      this.observer?.disconnect();
      clearTimeout(this.redirectTimer);
    }

    showStep(dialog, step) {
      clearTimeout(this.redirectTimer);
      dialog.querySelectorAll('[data-step]').forEach(item => {
        item.hidden = item.dataset.step !== step;
      });
      if (step !== 'initial') dialog.querySelector('[data-choice="initial"]').focus();
      if (step === 'initial' && dialog.classList.contains('gp-redirect')) {
        const bar = dialog.querySelector('.gp-progress');
        bar.getAnimations().forEach(animation => { animation.currentTime = 0; });
        this.redirectTimer = setTimeout(() => this.showStep(dialog, 'switch'), 1800);
      }
    }

    updateChart(metric) {
      // Illustrative totals by country and daily counts, never visitor data.
      const sample = {
        redirect: [[642,428,214], [130,171,144,207,183,210,239]],
        popup: [[221,309,120], [73,112,86,66,94,117,102]],
        block: [[16,9,32], [6,4,13,8,12,5,9]]
      };
      const [countries, days] = sample[metric];
      const report = this.querySelector('.gp-report');
      report.className = 'gp-report gp-glass gp-' + metric;
      report.querySelectorAll('[data-metric]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.metric === metric));
      });
      report.querySelector('.gp-total strong').textContent =
        countries.reduce((sum, n) => sum + n, 0).toLocaleString('en-US');
      report.querySelectorAll('.gp-row b').forEach((count, index) => {
        count.textContent = countries[index];
      });
      const low = Math.min(...days);
      const high = Math.max(...days);
      const y = days.map(value => 103 - 94 * (value - low) / (high - low));
      report.querySelectorAll('.gp-point').forEach((point, i) => {
        point.style.left = (i * 100 / (days.length - 1)) + '%';
        point.style.top = (y[i] * 100 / 125) + '%';
        point.dataset.count = days[i];
        point.setAttribute('aria-label', point.dataset.day + ', ' + days[i] + ' ' + metric + 's');
        point.onclick = () => point.focus({ preventScroll: true });
      });
      const width = 400 / (days.length - 1);
      let path = 'M0 ' + y[0];
      for (let i = 1; i < days.length; i++) {
        const mid = width * (i - .5);
        path += ' C' + mid + ' ' + y[i - 1] + ' ' + mid + ' ' + y[i] + ' ' + width * i + ' ' + y[i];
      }
      report.querySelector('.gp-line').setAttribute('d', path);
      report.querySelector('.gp-area').setAttribute('d', path + 'V125H0Z');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        report.querySelector('.gp-plot svg').animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -5px 0 -5px)' }],
          { duration: 480, easing: 'ease-out' }
        );
      }
    }
  });
}
