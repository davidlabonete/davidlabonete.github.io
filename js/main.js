var el = document.scrollingElement || document.documentElement;
var header_height = 80;
var sticky_header_height = $('#sticky-header').outerHeight();
var scroll_offset = header_height / 2;

$(window).on('load resize scroll', function(){
    if (el.scrollTop >= scroll_offset){
        $('#sticky-header').removeClass('fadeOutUp').css('display', 'flex').addClass('fadeInDown');;
    } else {
        $('#sticky-header').removeClass('fadeInDown').addClass('fadeOutUp');
    }
});

$(document).ready(function () {
    // Define the marquee behavior
    function startMarquee() {
        var $container = $('.marquee-container');
        var $content = $('.marquee-content');

        // Duplicate content for seamless scrolling
        $content.append($content.html());

        // Calculate animation duration based on content width
        var contentWidth = $content.width();
        var animationDuration = contentWidth / 50; // Adjust speed by changing '50'

        // Animate the scrolling
        $content.css({ left: '0%' }).animate(
            { left: `-${contentWidth / 2}px` },
            animationDuration * 1000,
            'linear',
            function () {
                startMarquee(); // Loop animation
            }
        );
    }

    // Initialize the marquee
    startMarquee();
});

/*
 * Replacements for the UIkit components the site used before moving to
 * Bootstrap (Bootstrap's own JS isn't needed). Timings and easing match UIkit
 * so the page behaves exactly as before.
 */

// Fade elements in when they scroll into view (was uk-scrollspy).
// Every direct child of [data-scrollspy] fades in once, 200ms apart.
(function () {
    var DELAY = 200;

    function wait(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    document.querySelectorAll('[data-scrollspy]').forEach(function (container) {
        var items = Array.prototype.slice.call(container.children);
        var queue = Promise.resolve();

        if (!('IntersectionObserver' in window)) {
            return;
        }

        items.forEach(function (item) { item.style.opacity = 0; });

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                var item = entry.target;
                if (!entry.isIntersecting || item.dataset.inview) {
                    return;
                }
                item.dataset.inview = 'queued';
                observer.unobserve(item);

                queue = queue.then(function () {
                    return wait(DELAY);
                }).then(function () {
                    item.style.opacity = '';
                    item.classList.add('animate-fade');
                    item.addEventListener('animationend', function done(e) {
                        if (e.target === item) {
                            item.classList.remove('animate-fade');
                            item.removeEventListener('animationend', done);
                        }
                    });
                    item.dataset.inview = 'true';
                });
            });
        }, { rootMargin: '-1px' });

        items.forEach(function (item) { observer.observe(item); });
    });
})();

// Smooth-scroll in-page links (was uk-scroll). Stops below any fixed header
// covering the target, like UIkit did.
(function () {
    // Where the element sits in the page flow, ignoring any sticky pinning
    function layoutRect(target) {
        if (getComputedStyle(target).position !== 'sticky') {
            return target.getBoundingClientRect();
        }
        var inline = target.style.position;
        target.style.position = 'static';
        var rect = target.getBoundingClientRect();
        target.style.position = inline;
        return rect;
    }

    function coveringHeight(target) {
        var rect = layoutRect(target);
        var positions = rect.top ? [0, rect.top] : [0];
        for (var p = 0; p < positions.length; p++) {
            var cover = null;
            var hits = document.elementsFromPoint(rect.left + rect.width / 2, positions[p]);
            for (var i = 0; i < hits.length; i++) {
                var el = hits[i];
                if (!el.contains(target) &&
                    getComputedStyle(el).position === 'fixed' &&
                    stackLevel(target, el) < (parseFloat(getComputedStyle(el).zIndex) || 0) &&
                    (!cover || cover.getBoundingClientRect().height < el.getBoundingClientRect().height)) {
                    cover = el;
                }
            }
            if (cover) {
                return cover.getBoundingClientRect().height;
            }
        }
        return 0;
    }

    // z-index of the outermost positioned ancestor of target that doesn't contain el
    function stackLevel(target, el) {
        var ancestors = [];
        for (var node = target.parentElement; node; node = node.parentElement) {
            ancestors.unshift(node);
        }
        for (var i = 0; i < ancestors.length; i++) {
            if (!ancestors[i].contains(el) && getComputedStyle(ancestors[i]).position !== 'static') {
                return parseFloat(getComputedStyle(ancestors[i]).zIndex) || 0;
            }
        }
        return 0;
    }

    function docTop(target) {
        return layoutRect(target).top + window.scrollY;
    }

    function scrollToTarget(target) {
        var scroller = document.scrollingElement || document.documentElement;
        var vv = window.visualViewport;
        var viewportHeight = vv ? Math.round(vv.height * vv.scale) : window.innerHeight;
        var maxScroll = scroller.scrollHeight - viewportHeight;
        var start = scroller.scrollTop;
        var top = Math.ceil(layoutRect(target).top + start);
        top = Math.min(Math.max(top, 0), maxScroll);

        var distance = top - start;
        var duration = 40 * Math.pow(Math.abs(distance), 0.375);
        var startTime = Date.now();
        var targetTop = docTop(target);
        var prev = 0;
        var frames = 15;

        return new Promise(function (resolve) {
            (function step() {
                var t = Math.min(Math.max((Date.now() - startTime) / duration, 0), 1);
                var percent = 0.5 * (1 - Math.cos(Math.PI * t));
                var diff = 0;
                if (start + distance < maxScroll) {
                    diff = docTop(target) - targetTop - coveringHeight(target);
                }

                scroller.style.scrollBehavior = 'auto';
                scroller.scrollTop = start + (distance + diff) * percent;
                scroller.style.scrollBehavior = '';

                if (percent === 1 && (prev === diff || !frames--)) {
                    resolve();
                } else {
                    prev = diff;
                    requestAnimationFrame(step);
                }
            })();
        });
    }

    document.addEventListener('click', function (e) {
        if (e.defaultPrevented) {
            return;
        }
        var link = e.target.closest && e.target.closest('a[data-scroll]');
        if (!link || link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) {
            return;
        }

        var id = link.hash.slice(1);
        try { id = decodeURIComponent(id); } catch (err) { /* keep raw */ }
        var target = id ? document.getElementById(id) : document.documentElement;
        if (!target) {
            return;
        }

        e.preventDefault();
        if (window.location.href !== link.href) {
            window.history.pushState({}, '', link.href);
        }

        scrollToTarget(target).then(function () {
            if (!target.matches('a[href], button, input, select, textarea, [tabindex]')) {
                target.setAttribute('tabindex', '-1');
                target.addEventListener('blur', function () { target.removeAttribute('tabindex'); }, { once: true });
            }
            target.focus({ preventScroll: true });
        });
    });
})();


// Stacked sections: a pinned section taller than the screen only pins once its
// bottom is in view, so nothing is covered before it has been seen.
(function () {
    var pins = document.querySelectorAll('.stack-pin');
    if (!pins.length) {
        return;
    }

    function update() {
        var viewport = window.innerHeight;
        pins.forEach(function (section) {
            section.style.top = Math.min(0, viewport - section.offsetHeight) + 'px';
        });
    }

    update();
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    if ('ResizeObserver' in window) {
        var observer = new ResizeObserver(update);
        pins.forEach(function (section) { observer.observe(section); });
    }
})();

// Skills slider: infinite loop, one slide per tick (was uk-slider with autoplay).
(function () {
    document.querySelectorAll('[data-slider]').forEach(function (slider) {
        var list = slider.querySelector('.skills-slider-items');
        var slides = Array.prototype.slice.call(list.children);
        var interval = parseInt(slider.getAttribute('data-slider-interval'), 10) || 7000;
        var index = 0;
        var prevIndex = -1;
        var animating = false;
        var timer = null;

        if (slides.length < 2) {
            return;
        }

        function width(el) {
            return el.getBoundingClientRect().width;
        }

        function leftOf(el) {
            return el.getBoundingClientRect().left - list.getBoundingClientRect().left;
        }

        function maxLeft() {
            var total = slides.reduce(function (sum, el) { return sum + width(el); }, 0);
            return Math.max(0, total - width(list));
        }

        function setTranslate(x) {
            list.style.transform = x ? 'translate3d(' + x + 'px, 0, 0)' : '';
        }

        // Slides before the outgoing one move to the end so the strip never runs out
        function reorder() {
            slides.forEach(function (slide, i) {
                slide.style.order = prevIndex >= 0 && i < prevIndex ? 1 : '';
            });
        }

        // Snap to the current slide (on resize)
        function settle() {
            if (animating || prevIndex < 0) {
                return;
            }
            reorder();
            setTranslate(-Math.min(leftOf(slides[index]), maxLeft()));
        }

        function next() {
            if (animating || !slider.offsetWidth) {
                return;
            }
            animating = true;

            prevIndex = index;
            index = (index + 1) % slides.length;

            var avgWidth = slides.reduce(function (sum, el) { return sum + width(el); }, 0) / slides.length;
            var duration = Math.round((0.5 * avgWidth + 300) * (width(slides[prevIndex]) / avgWidth));

            reorder();

            // Reset to the outgoing slide without animating
            list.style.transitionProperty = 'none';
            setTranslate(0);
            void list.offsetHeight;

            var to = Math.min(leftOf(slides[index]), maxLeft());
            var finished = false;
            function done() {
                if (finished) {
                    return;
                }
                finished = true;
                clearTimeout(fallback);
                list.removeEventListener('transitionend', onEnd);
                list.style.transitionProperty = '';
                list.style.transitionDuration = '';
                list.style.transitionTimingFunction = '';
                requestAnimationFrame(function () { animating = false; });
            }
            function onEnd(e) {
                if (e.target === list) {
                    done();
                }
            }
            var fallback = setTimeout(done, duration);
            list.addEventListener('transitionend', onEnd);

            list.style.transitionProperty = 'transform';
            list.style.transitionDuration = duration + 'ms';
            list.style.transitionTimingFunction = 'ease';
            setTranslate(-to);
        }

        function start() {
            stop();
            timer = setInterval(next, interval);
        }

        function stop() {
            clearInterval(timer);
        }

        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                stop();
            } else {
                start();
            }
        });

        window.addEventListener('resize', settle);

        start();
    });
})();

/* Projects page: screenshot gallery in a <dialog> */
(function () {
    var dialog = document.querySelector('.gallery-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') {
        return;
    }

    var title = dialog.querySelector('.gallery-title');
    var visit = dialog.querySelector('.gallery-visit');
    var body = dialog.querySelector('.gallery-body');
    var opener = null;

    document.querySelectorAll('button.project-preview').forEach(function (button) {
        button.addEventListener('click', function () {
            var card = button.closest('.project-card');
            var link = card.querySelector('.project-link');

            title.textContent = card.querySelector('h3').textContent;
            visit.href = link.href;
            body.replaceChildren(card.querySelector('.project-shots').content.cloneNode(true));
            body.scrollTop = 0;

            opener = button;
            document.documentElement.classList.add('gallery-open');
            dialog.showModal();
        });
    });

    dialog.querySelector('.gallery-close').addEventListener('click', function () {
        dialog.close();
    });

    // click on the backdrop closes it
    dialog.addEventListener('click', function (e) {
        if (e.target === dialog) {
            dialog.close();
        }
    });

    dialog.addEventListener('close', function () {
        document.documentElement.classList.remove('gallery-open');
        body.replaceChildren();
        if (opener) {
            opener.focus();
        }
    });
})();
