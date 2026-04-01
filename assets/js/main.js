/* ============================================
   772 IMPLANT V3 - MAIN JAVASCRIPT
   Interactive features, animations, and form handling
   ============================================ */

(function() {
  'use strict';

  // ---------- Configuration ----------
  const CONFIG = {
    // Google Apps Script Web App URL - UPDATE THIS AFTER DEPLOYMENT
    GOOGLE_SCRIPT_URL: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec'
  };

  // ---------- Submit to Google Apps Script ----------
  async function submitToGoogleScript(data) {
    try {
      const response = await fetch(CONFIG.GOOGLE_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors', // Required for Google Apps Script
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });
      
      // With no-cors, we can't read the response, so assume success
      return { success: true };
    } catch (error) {
      console.error('Form submission error:', error);
      return { success: false, error: error.message };
    }
  }

  // ---------- DOM Elements ----------
  const header = document.querySelector('.header');
  const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
  const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
  const mobileMenuOverlay = document.querySelector('.mobile-menu-overlay');
  const mobileMenu = document.querySelector('.mobile-menu');
  const mobileMenuClose = document.querySelector('.mobile-menu-close');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

  // ---------- Header Scroll Effect ----------
  function handleHeaderScroll() {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }

  window.addEventListener('scroll', handleHeaderScroll);
  handleHeaderScroll(); // Initial check

  // ---------- Mobile Menu ----------
  function openMobileMenu() {
    mobileMenuOverlay.classList.add('active');
    mobileMenu.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileMenu() {
    mobileMenuOverlay.classList.remove('active');
    mobileMenu.classList.remove('active');
    document.body.style.overflow = '';
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', openMobileMenu);
  }

  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', openMobileMenu);
  }

  if (mobileMenuOverlay) {
    mobileMenuOverlay.addEventListener('click', closeMobileMenu);
  }

  if (mobileMenuClose) {
    mobileMenuClose.addEventListener('click', closeMobileMenu);
  }

  mobileNavLinks.forEach(link => {
    link.addEventListener('click', closeMobileMenu);
  });

  // Close menu on escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('active')) {
      closeMobileMenu();
    }
  });

  // ---------- Scroll Animations ----------
  function initScrollAnimations() {
    const animatedElements = document.querySelectorAll('.animate-on-scroll, .stagger-children');
    
    if (!animatedElements.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.15,
      rootMargin: '0px 0px -50px 0px'
    });

    animatedElements.forEach(el => observer.observe(el));
  }

  // ---------- FAQ Accordion ----------
  function initFAQ() {
    const faqItems = document.querySelectorAll('.faq-item');
    
    faqItems.forEach(item => {
      const question = item.querySelector('.faq-question');
      
      question.addEventListener('click', () => {
        const isActive = item.classList.contains('active');
        
        // Close all other items
        faqItems.forEach(otherItem => {
          otherItem.classList.remove('active');
        });
        
        // Toggle current item
        if (!isActive) {
          item.classList.add('active');
        }
      });
    });
  }

  // ---------- Lead Capture Popup ----------
  const popup = {
    overlay: document.getElementById('lead-popup'),
    closeBtn: document.querySelector('.popup-close'),
    form: document.getElementById('popup-form'),
    successContent: document.querySelector('.popup-success'),
    formContent: document.querySelector('.popup-form'),
    
    shown: false,
    timeout: null,
    
    init() {
      if (!this.overlay) return;
      
      // Check if already shown this session
      if (sessionStorage.getItem('leadPopupShown')) {
        return;
      }
      
      // Delay showing popup
      this.timeout = setTimeout(() => {
        this.show();
      }, 15000); // 15 seconds
      
      // Show on scroll exit (when user scrolls up quickly)
      let lastScrollY = window.scrollY;
      window.addEventListener('scroll', () => {
        const currentScrollY = window.scrollY;
        if (currentScrollY < lastScrollY && currentScrollY < 200 && !this.shown) {
          clearTimeout(this.timeout);
          this.show();
        }
        lastScrollY = currentScrollY;
      });
      
      // Event listeners
      if (this.closeBtn) {
        this.closeBtn.addEventListener('click', () => this.hide());
      }
      
      if (this.overlay) {
        this.overlay.addEventListener('click', (e) => {
          if (e.target === this.overlay) {
            this.hide();
          }
        });
      }
      
      // Form submission
      if (this.form) {
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
      }
      
      // Close on escape
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.overlay.classList.contains('active')) {
          this.hide();
        }
      });
    },
    
    show() {
      if (this.shown) return;
      this.overlay.classList.add('active');
      this.shown = true;
      sessionStorage.setItem('leadPopupShown', 'true');
      document.body.style.overflow = 'hidden';
    },
    
    hide() {
      this.overlay.classList.remove('active');
      document.body.style.overflow = '';
    },
    
    handleSubmit(e) {
      e.preventDefault();
      
      const formData = new FormData(this.form);
      const data = Object.fromEntries(formData);
      data.formType = 'popup';
      
      // Submit to Google Apps Script
      submitToGoogleScript(data).then(result => {
        if (result.success) {
          this.showSuccess();
        } else {
          alert('There was an error submitting your form. Please call us at (772) 467-5268.');
        }
      });
    },
    
    showSuccess() {
      if (this.formContent) this.formContent.style.display = 'none';
      if (this.successContent) this.successContent.classList.add('active');
      
      setTimeout(() => {
        this.hide();
      }, 3000);
    }
  };

  // ---------- Gallery Slider ----------
  function initGallerySlider() {
    const slider = document.querySelector('.gallery-slider');
    if (!slider) return;
    
    const slides = slider.querySelectorAll('.gallery-slide');
    const prevBtn = slider.querySelector('.gallery-prev');
    const nextBtn = slider.querySelector('.gallery-next');
    
    if (slides.length <= 1) return;
    
    let currentSlide = 0;
    
    function goToSlide(index) {
      if (index < 0) index = slides.length - 1;
      if (index >= slides.length) index = 0;
      
      currentSlide = index;
      const offset = -currentSlide * 100;
      slider.querySelector('.gallery-slides').style.transform = `translateX(${offset}%)`;
    }
    
    if (prevBtn) {
      prevBtn.addEventListener('click', () => goToSlide(currentSlide - 1));
    }
    
    if (nextBtn) {
      nextBtn.addEventListener('click', () => goToSlide(currentSlide + 1));
    }
    
    // Auto-advance
    setInterval(() => goToSlide(currentSlide + 1), 5000);
  }

  // ---------- Quiz Functionality ----------
  const quiz = {
    container: document.querySelector('.quiz-container'),
    steps: [],
    currentStep: 0,
    answers: {},
    
    init() {
      if (!this.container) return;
      
      this.steps = this.container.querySelectorAll('.quiz-step');
      const nextBtn = this.container.querySelector('.quiz-next');
      const prevBtn = this.container.querySelector('.quiz-prev');
      const options = this.container.querySelectorAll('.quiz-option');
      
      // Option selection
      options.forEach(option => {
        option.addEventListener('click', () => {
          const step = option.closest('.quiz-step');
          const stepIndex = Array.from(this.steps).indexOf(step);
          
          // Remove selection from siblings
          step.querySelectorAll('.quiz-option').forEach(opt => {
            opt.classList.remove('selected');
          });
          
          option.classList.add('selected');
          
          // Store answer
          const questionId = step.dataset.question;
          this.answers[questionId] = option.dataset.value;
        });
      });
      
      // Navigation
      if (nextBtn) {
        nextBtn.addEventListener('click', () => this.nextStep());
      }
      
      if (prevBtn) {
        prevBtn.addEventListener('click', () => this.prevStep());
      }
      
      this.updateProgress();
    },
    
    nextStep() {
      if (this.currentStep < this.steps.length - 1) {
        this.steps[this.currentStep].classList.remove('active');
        this.currentStep++;
        this.steps[this.currentStep].classList.add('active');
        this.updateProgress();
      }
    },
    
    prevStep() {
      if (this.currentStep > 0) {
        this.steps[this.currentStep].classList.remove('active');
        this.currentStep--;
        this.steps[this.currentStep].classList.add('active');
        this.updateProgress();
      }
    },
    
    updateProgress() {
      const dots = document.querySelectorAll('.quiz-progress-dot');
      dots.forEach((dot, index) => {
        dot.classList.remove('active', 'completed');
        if (index === this.currentStep) {
          dot.classList.add('active');
        } else if (index < this.currentStep) {
          dot.classList.add('completed');
        }
      });
      
      // Show/hide nav buttons
      const prevBtn = this.container.querySelector('.quiz-prev');
      const nextBtn = this.container.querySelector('.quiz-next');
      
      if (prevBtn) {
        prevBtn.style.display = this.currentStep === 0 ? 'none' : 'inline-flex';
      }
      
      if (nextBtn) {
        nextBtn.textContent = this.currentStep === this.steps.length - 1 ? 'See Results' : 'Continue';
      }
    }
  };

  // ---------- Form Validation ----------
  function initForms() {
    const forms = document.querySelectorAll('form[data-validate]');
    
    forms.forEach(form => {
      form.addEventListener('submit', (e) => {
        let isValid = true;
        
        // Clear previous errors
        form.querySelectorAll('.form-error').forEach(err => err.remove());
        form.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
        
        // Check required fields
        form.querySelectorAll('[required]').forEach(field => {
          if (!field.value.trim()) {
            isValid = false;
            showFieldError(field, 'This field is required');
          }
        });
        
        // Check email fields
        form.querySelectorAll('[type="email"]').forEach(field => {
          if (field.value && !isValidEmail(field.value)) {
            isValid = false;
            showFieldError(field, 'Please enter a valid email address');
          }
        });
        
        // Check phone fields
        form.querySelectorAll('[type="tel"]').forEach(field => {
          if (field.value && !isValidPhone(field.value)) {
            isValid = false;
            showFieldError(field, 'Please enter a valid phone number');
          }
        });
        
        if (!isValid) {
          e.preventDefault();
        }
      });
    });
  }

  function showFieldError(field, message) {
    field.classList.add('error');
    const error = document.createElement('div');
    error.className = 'form-error';
    error.textContent = message;
    field.parentNode.appendChild(error);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isValidPhone(phone) {
    return /^[\d\s\-\(\)\+]{10,}$/.test(phone);
  }

  // ---------- Smooth Scroll for Anchor Links ----------
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href === '#') return;
        
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          const headerHeight = header ? header.offsetHeight : 0;
          const targetPosition = target.offsetTop - headerHeight - 20;
          
          window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
          });
        }
      });
    });
  }

  // ---------- Phone Number Formatting ----------
  function initPhoneFormatting() {
    document.querySelectorAll('[type="tel"]').forEach(input => {
      input.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        
        if (value.length >= 6) {
          value = `(${value.slice(0,3)}) ${value.slice(3,6)}-${value.slice(6,10)}`;
        } else if (value.length >= 3) {
          value = `(${value.slice(0,3)}) ${value.slice(3)}`;
        }
        
        e.target.value = value;
      });
    });
  }

  // ---------- Active Nav Link ----------
  function setActiveNavLink() {
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
      link.classList.remove('active');
      const href = link.getAttribute('href');
      
      if (href === '/' && currentPath === '/') {
        link.classList.add('active');
      } else if (href !== '/' && currentPath.includes(href)) {
        link.classList.add('active');
      }
    });
  }

  // ---------- Initialize Everything ----------
  function init() {
    initScrollAnimations();
    initFAQ();
    popup.init();
    initGallerySlider();
    quiz.init();
    initForms();
    initSmoothScroll();
    initPhoneFormatting();
    setActiveNavLink();
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
