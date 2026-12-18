-- Pins the 47 Google Ads report tables that had no working pinned connection
-- to MarketingCaptain's connection f90a38d3, which synced every one of them
-- until 12.12 02:12 UTC. Then a second Google Ads connection (58fe6bfe) was
-- added to the tenant, the unpinned tables resolved to it as the newest one,
-- and Google answered 401 for every account (13.12 pulse: "סנכרון ישן או חסר:
-- Google" at most clients).
--
-- Touches exactly these rows: the 44 tables with no integrationId and the 3
-- pinned to DMM's connection 41ae87d2 (inactive, invalid_grant since 4.10).
-- A table pinned since to another connection keeps it. On an environment
-- without these rows or this connection (Staging) it changes nothing.
-- Fires crm_tables_sync_client_card, which rewrites the same account id.

DO $$
DECLARE
  v_connection constant uuid := 'f90a38d3-875c-41fa-8cb4-e6669234080e';
  v_dead_pin constant text := '41ae87d2-dc3c-41d5-9343-61937eef26df';
  v_pinned integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_integrations
    WHERE id = v_connection AND integration_type = 'google_ads' AND is_active
  ) THEN
    RAISE NOTICE 'pin_google_ads_tables: connection % not active here, skipped', v_connection;
    RETURN;
  END IF;

  UPDATE public.crm_tables
  SET integration_settings =
    coalesce(integration_settings, '{}'::jsonb) - 'integration_id'
      || jsonb_build_object('integrationId', v_connection::text)
  WHERE integration_type = 'google_ads'
    AND coalesce(
      integration_settings ->> 'integrationId',
      integration_settings ->> 'integration_id',
      v_dead_pin
    ) = v_dead_pin
    AND id IN (
      -- MarketingCaptain (7)
      '06b21c45-d9c0-4e93-8282-3c5fac5f7e6b', '278606d9-d920-4031-a692-d6fea74fed39',
      '3bcf4243-e9ed-43fb-ba84-69e0557463d1', '5d2462af-096f-4254-bff3-1400da6a7342',
      'b7d91e39-8127-4932-bae0-5b606b2bf373', 'd55a2df5-b586-41d7-bdb0-c68132445fec',
      'ee996b83-c1dc-4192-8818-f4e0d50e936c',
      -- DMM, unpinned (37)
      '0148f441-86d1-4439-82b8-0d95b612ed84', '04ff4d71-716f-4470-be8c-98dc5e76a687',
      '09393c0b-927c-4d5c-a31b-a59459be1344', '0b92f59b-e4dd-4e7a-82c4-c48468e59e42',
      '1dd7f51b-6aa2-49ed-99ef-a77d8adaefd5', '1f3dbd23-d278-4b6c-9347-13eac6397b76',
      '20752b14-93f2-49da-83cb-3e0332ca092a', '3714f880-341e-4a67-b4d3-8439529f42cd',
      '38f0e650-e3e3-4fcc-9700-1426c1b3e0ef', '455d490b-649a-4769-bef6-d7275fa2f6fb',
      '58187df4-a4da-438d-bc5f-1a91a06b026c', '60fe227b-91c9-4d0f-be93-35725e145c4e',
      '6f58796d-ff04-4782-8406-6dcb9d2b2149', '70d7ce9f-a7be-4809-adf0-af37ef1c3aaf',
      '75b69841-d3fa-4db0-b421-99e89dedbb97', '793ff23a-4005-45fc-a32b-03597d422d75',
      '8603da96-fc25-4a13-affc-9f6ca8d52221', '862ec613-9ab2-4ac1-82af-509aef09ec8a',
      '8772b01d-236c-468c-aa5e-53ebb32d3e4d', '8d71f89d-9170-40c2-88c7-93de6ecb5641',
      '945cc8eb-45d0-4521-a9f9-4b1b2acbd6e5', 'a49120e6-85d1-4e1e-9036-0b86b7d421d8',
      'b256ce92-3805-41d0-9456-040770ccff54', 'b54574c5-b8dc-410e-a079-e8ed6b399b8c',
      'cc909817-aee9-4679-8f6e-39bd66291721', 'cde4f7d1-370d-42c4-a0a8-ea4d09d6ab1f',
      'd66bcc05-fd0a-42a0-979f-d23dd7e4a4eb', 'e0c66bf0-8e9a-43af-84ed-38657258d2f4',
      'e1cdf38f-b560-4602-bd35-5bf6aaf314b6', 'e38a3d2f-fcf4-464d-8fb1-526a4fec04ba',
      'e59a220a-9c79-486b-a46a-a9970070367f', 'ea39e5c5-c741-49ba-b287-f41955602969',
      'f3e9f07b-c1ef-4dba-8b5d-4d072bedd580', 'f969b202-6ed4-4d0e-af3e-35a6c8bf8433',
      'fa71148f-d85b-43d6-be06-57ed3b13e74c', 'faff8b58-9b79-46eb-8ad3-a03a22f9c270',
      'fc331dde-f4c5-49bf-bc4b-8775d5b0aaea',
      -- DMM, pinned to the dead 41ae87d2 (3)
      '9956cb10-80b2-4b20-9092-1c62cb2ac992', 'a8f36fa9-ce88-4e87-92ea-b142d0526355',
      'ebcf4c20-8a78-4f98-9d04-be2cb4524e69'
    );
  GET DIAGNOSTICS v_pinned = ROW_COUNT;
  RAISE NOTICE 'pin_google_ads_tables: % tables pinned to %', v_pinned, v_connection;
END;
$$;
