import { fillIn, blur, render, waitFor } from "@ember/test-helpers";
import { hbs } from "ember-cli-htmlbars";
import { setFlatpickrDate } from "ember-flatpickr/test-support/helpers";
import { setLocale } from "ember-intl/test-support";
import { module, test } from "qunit";

import { setupRenderingTest } from "dummy/tests/helpers";

module("Integration | Component | cf-field/input/date", function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    this.owner.resolveRegistration("config:environment")["ember-caluma"] = {
      FLATPICKR_DATE_FORMAT: {
        de: "d.m.Y",
        fr: "d.m.Y",
        en: "m/d/Y",
      },
      FLATPICKR_DATE_FORMAT_DEFAULT: "m/d/Y",
    };
  });

  test("it computes the proper element id", async function (assert) {
    await render(hbs`<CfField::Input::Date @field={{hash pk="test-id"}} />`);

    assert.dom("#test-id").exists();
  });

  test("it renders an input tag", async function (assert) {
    await render(hbs`<CfField::Input::Date />`);
    assert.ok(this.element);
  });

  test("it triggers save when selecting a date", async function (assert) {
    assert.expect(1);

    this.save = (value) => assert.strictEqual(value, "2013-04-28");

    await render(hbs`<CfField::Input::Date @onSave={{this.save}} />`);

    await setFlatpickrDate("input", new Date(2013, 3, 28)); // month is zero based
  });

  test("it renders disabled", async function (assert) {
    setLocale(["de-ch", "de"]);

    this.field = { answer: { value: "2021-09-10" } };

    await render(
      hbs`<CfField::Input::Date @disabled={{true}} @field={{this.field}} />`,
    );

    await waitFor(".ember-flatpickr-input.input");

    assert.dom(".ember-flatpickr-input.input").hasAttribute("type", "text");
    assert.dom(".ember-flatpickr-input.input").hasValue("10.09.2021");
    assert
      .dom(".ember-flatpickr-input.flatpickr-input")
      .hasAttribute("readonly");
    assert
      .dom(".ember-flatpickr-input.flatpickr-input")
      .hasClass("uk-disabled");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("2021-09-10");
  });

  test("it works on input", async function (assert) {
    this.value = null;

    await render(hbs`<CfField::Input::Date @onSave={{fn (mut this.value)}} />`);

    await setLocale("en-us");
    await fillIn(".ember-flatpickr-input.input", "something");
    await blur();
    assert.strictEqual(this.value, null);
    assert.dom(".ember-flatpickr-input.input").hasValue("");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("");

    await fillIn(".ember-flatpickr-input.input", "1/30/2013");
    await blur();
    assert.strictEqual(this.value, "2013-01-30");
    assert.dom(".ember-flatpickr-input.input").hasValue("01/30/2013");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("2013-01-30");

    await setLocale("de-ch");
    await fillIn(".ember-flatpickr-input.input", "20.2.2022");
    await blur();
    assert.strictEqual(this.value, "2022-02-20");
    assert.dom(".ember-flatpickr-input.input").hasValue("20.02.2022");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("2022-02-20");

    await fillIn(".ember-flatpickr-input.input", "25.03.2021");
    await blur();
    assert.strictEqual(this.value, "2021-03-25");
    assert.dom(".ember-flatpickr-input.input").hasValue("25.03.2021");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("2021-03-25");
  });

  test("it shows a saved date before the minimum and validates manually entered dates", async function (assert) {
    setLocale("en-us");
    this.field = { answer: { value: "2021-09-10" } };
    this.value = this.field.answer.value;

    await render(hbs`
      <CfField::Input::Date
        @field={{this.field}}
        @minDate="2021-10-01"
        @onSave={{fn (mut this.value)}}
      />
    `);

    assert.dom(".ember-flatpickr-input.input").hasValue("09/10/2021");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("2021-09-10");

    // Reject a date before the minimum.
    await fillIn(".ember-flatpickr-input.input", "09/11/2021");
    await blur();
    assert.strictEqual(this.value, null);
    assert.dom(".ember-flatpickr-input.input").hasValue("");

    // Accept the minimum date.
    await fillIn(".ember-flatpickr-input.input", "10/01/2021");
    await blur();
    assert.strictEqual(this.value, "2021-10-01");
    assert.dom(".ember-flatpickr-input.input").hasValue("10/01/2021");

    // Reject unparseable text after changing the date.
    await fillIn(".ember-flatpickr-input.input", "not-a-date");
    await blur();
    assert.strictEqual(this.value, null);
    assert.dom(".ember-flatpickr-input.input").hasValue("");
    assert.dom(".ember-flatpickr-input.flatpickr-input").hasValue("");
  });

  test("it shows a saved date outside the allowlist and accepts an allowed past date", async function (assert) {
    setLocale("en-us");
    this.field = { answer: { value: "2021-09-10" } };
    this.value = this.field.answer.value;

    await render(hbs`
      <CfField::Input::Date
        @field={{this.field}}
        @enable={{array "2021-09-09" "2021-09-13"}}
        @onSave={{fn (mut this.value)}}
      />
    `);

    assert.dom(".ember-flatpickr-input.input").hasValue("09/10/2021");

    // Reject a date outside the allowlist.
    await fillIn(".ember-flatpickr-input.input", "09/11/2021");
    await blur();
    assert.strictEqual(this.value, null);
    assert.dom(".ember-flatpickr-input.input").hasValue("");

    // Accept an allowed past date.
    await fillIn(".ember-flatpickr-input.input", "09/09/2021");
    await blur();
    assert.strictEqual(this.value, "2021-09-09");
    assert.dom(".ember-flatpickr-input.input").hasValue("09/09/2021");
  });

  test("it renders a11y relevant properties on the alt input field", async function (assert) {
    this.field = { labelId: "field-1:label" };

    await render(
      hbs`<CfField::Input::Date @field={{this.field}} aria-label="Custom label" />`,
    );

    assert.dom("input[type=text]").hasAttribute("aria-label", "Custom label");
    assert
      .dom("input[type=text]")
      .hasAttribute("aria-labelledby", "field-1:label");
  });
});
