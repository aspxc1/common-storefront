import { useState } from "react";
import { useCommerce } from "../../lib/commerce";
import {
  ActionForm,
  ConfirmButton,
  Field,
  Icon,
  Status,
} from "../../components/ui";
import type { Address } from "../../types";
import { AddressText, AsyncAction, SectionTitle, value } from "./shared";

export function Addresses() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const address = editing && editing !== "new" ? editing : undefined;
  return (
    <>
      <SectionTitle
        title="Delivery addresses"
        description="One less thing to fill in next time."
      >
        <button
          className="button outline"
          type="button"
          onClick={() => setEditing("new")}
        >
          Add an address
          <Icon name="plus" />
        </button>
      </SectionTitle>
      {state.addresses.length ? (
        <div className="account-address-list">
          {state.addresses.map((item) => (
            <section className="account-address" key={item.id}>
              <div className="account-address-title">
                <h3>{item.label}</h3>
                {item.isDefault && <Status value="default" />}
              </div>
              <AddressText address={item} />
              <div className="account-address-actions">
                <button
                  className="text-link"
                  type="button"
                  onClick={() => setEditing(item)}
                >
                  Edit
                  <Icon name="edit" />
                </button>
                {!item.isDefault && (
                  <AsyncAction
                    className="text-link"
                    onClick={async () => {
                      await run({
                        type: "saveAddress",
                        address: { ...item, isDefault: true },
                      });
                      notify("Default delivery address updated.");
                    }}
                  >
                    Make default
                  </AsyncAction>
                )}
                <ConfirmButton
                  title="Remove this address?"
                  description="This removes it from your saved addresses. Existing orders keep their original delivery details."
                  onConfirm={async () => {
                    await run({ type: "removeAddress", id: item.id });
                    if (address?.id === item.id) setEditing(null);
                    notify("Address removed.");
                  }}
                >
                  Remove
                </ConfirmButton>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="account-address-empty">
          <Icon name="home" />
          <h3>Your first address belongs here.</h3>
          <p>
            Save a delivery address to make your next checkout a little easier.
          </p>
          <button className="button red" onClick={() => setEditing("new")}>
            Add your first address
            <Icon name="plus" />
          </button>
        </div>
      )}
      {editing && (
        <section className="account-section account-address-editor">
          <SectionTitle title={address ? "Edit address" : "Add an address"}>
            <button
              className="text-link"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel
              <Icon name="close" />
            </button>
          </SectionTitle>
          <ActionForm
            className="account-form"
            key={address?.id || "new"}
            submitLabel={address ? "Save address" : "Add address"}
            onSubmit={async (data) => {
              await run({
                type: "saveAddress",
                address: {
                  id: address?.id || crypto.randomUUID(),
                  label: value(data, "label"),
                  name: value(data, "addressName"),
                  line1: value(data, "line1"),
                  city: value(data, "city"),
                  postalCode: value(data, "postalCode"),
                  country: value(data, "country"),
                  isDefault:
                    Boolean(address?.isDefault) ||
                    !state.addresses.length ||
                    Boolean(data.get("isDefault")),
                },
              });
              setEditing(null);
              notify("Delivery address saved.");
            }}
          >
            <Field
              label="Address name"
              name="label"
              defaultValue={address?.label}
              hint="For example, Home or Work."
            />
            <Field
              label="Recipient’s full name"
              name="addressName"
              defaultValue={address?.name || state.user.name}
            />
            <Field
              label="Street address"
              name="line1"
              defaultValue={address?.line1}
            />
            <div className="account-field-grid">
              <Field label="City" name="city" defaultValue={address?.city} />
              <Field
                label="Postal code"
                name="postalCode"
                defaultValue={address?.postalCode}
              />
            </div>
            <Field label="Country" name="country">
              <select
                name="country"
                id="field-country"
                defaultValue="United States"
              >
                <option>United States</option>
              </select>
            </Field>
            <label className="account-check">
              <input
                name="isDefault"
                type="checkbox"
                disabled={
                  Boolean(address?.isDefault) || !state.addresses.length
                }
                defaultChecked={address?.isDefault || !state.addresses.length}
              />
              <span>
                Use as my default delivery address
                {address?.isDefault && (
                  <small className="account-default-hint">
                    To change this, make another saved address the default.
                  </small>
                )}
              </span>
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}
