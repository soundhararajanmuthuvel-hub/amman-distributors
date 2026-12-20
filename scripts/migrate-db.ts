import { poolConnection } from "../src/db";

async function runMigration() {
  console.log("==========================================");
  console.log(" AIVEN MYSQL DATABASE SCHEMA MIGRATION");
  console.log("==========================================");

  if (!poolConnection) {
    console.error("ERROR: DATABASE_URL environment variable is not defined.");
    process.exit(1);
  }

  const tableQueries = [
    // 1. Users
    `CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      email VARCHAR(100),
      password_hash VARCHAR(255),
      role ENUM('superadmin', 'admin', 'supervisor', 'salesman') NOT NULL DEFAULT 'salesman',
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 2. Products
    `CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      sku VARCHAR(50) NOT NULL DEFAULT '',
      barcode VARCHAR(50),
      category VARCHAR(50) NOT NULL,
      pack_size VARCHAR(50) NOT NULL,
      unit VARCHAR(20) NOT NULL DEFAULT 'pkt',
      unit_volume DECIMAL(8, 3) DEFAULT 0.000,
      unit_weight DECIMAL(8, 3) DEFAULT 0.000,
      pieces_per_crate INT NOT NULL DEFAULT 1,
      hsn_code VARCHAR(30) DEFAULT '',
      mrp DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      rate DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      current_purchase_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      gst_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
      min_stock INT NOT NULL DEFAULT 10,
      supplier_id VARCHAR(50),
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 2a. Suppliers
    `CREATE TABLE IF NOT EXISTS suppliers (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      code VARCHAR(50) NOT NULL DEFAULT '',
      phone VARCHAR(20) NOT NULL,
      alt_phone VARCHAR(20),
      address VARCHAR(250),
      billing_address VARCHAR(250),
      delivery_address VARCHAR(250),
      gstin VARCHAR(30),
      payment_terms VARCHAR(100) DEFAULT 'Immediate',
      opening_balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      current_payable DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      last_purchase_date DATE,
      last_purchase_amount DECIMAL(10, 2) DEFAULT 0.00,
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 2b. Supplier Product Prices
    `CREATE TABLE IF NOT EXISTS supplier_product_prices (
      id VARCHAR(50) PRIMARY KEY,
      supplier_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      purchase_price DECIMAL(10, 2) NOT NULL,
      previous_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      diff_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      percentage_change DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
      invoice_id VARCHAR(50),
      changed_by VARCHAR(50),
      effective_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 3. Customers
    `CREATE TABLE IF NOT EXISTS customers (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      owner VARCHAR(100),
      phone VARCHAR(20) NOT NULL,
      address VARCHAR(250),
      type VARCHAR(50) NOT NULL DEFAULT 'Retail Shop',
      active BOOLEAN NOT NULL DEFAULT true,
      salesman_id VARCHAR(50) NOT NULL,
      opening_outstanding DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 4. Customer Product Prices
    `CREATE TABLE IF NOT EXISTS customer_product_prices (
      id VARCHAR(50) PRIMARY KEY,
      customer_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      selling_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(50)
    ) ENGINE=InnoDB;`,

    // 5. Purchase Invoices
    `CREATE TABLE IF NOT EXISTS purchase_invoices (
      id VARCHAR(50) PRIMARY KEY,
      date DATE NOT NULL,
      supplier_id VARCHAR(50),
      supplier VARCHAR(100) NOT NULL,
      bill_no VARCHAR(50) NOT NULL,
      invoice_number VARCHAR(50),
      po_number VARCHAR(50),
      route VARCHAR(100),
      sub_route VARCHAR(100),
      session ENUM('MORNING', 'EVENING', 'OTHER') NOT NULL DEFAULT 'MORNING',
      vehicle_number VARCHAR(50),
      driver_name VARCHAR(100),
      salesman_name VARCHAR(100),
      billing_address VARCHAR(250),
      delivery_address VARCHAR(250),
      supplier_address VARCHAR(250),
      supplier_gstin VARCHAR(30),
      supplier_mobile VARCHAR(20),
      notes VARCHAR(500),
      status ENUM('DRAFT', 'BILL_UPLOADED', 'DATA_ENTERED', 'VERIFICATION_PENDING', 'PHYSICAL_COUNT_PENDING', 'READY_TO_CONFIRM', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
      crates_total INT DEFAULT 0,
      packets_total INT DEFAULT 0,
      pieces_total INT DEFAULT 0,
      volume_weight_total DECIMAL(10, 3) DEFAULT 0.000,
      taxable_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      cgst_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      sgst_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      igst_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      round_off DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      paid_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      pending_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      payment_status ENUM('paid', 'partial', 'pending') NOT NULL DEFAULT 'pending',
      payment_mode ENUM('cash', 'upi', 'bank', 'other') DEFAULT 'cash',
      bill_photo VARCHAR(250),
      account_op_balance DECIMAL(10, 2) DEFAULT 0.00,
      account_sales DECIMAL(10, 2) DEFAULT 0.00,
      account_cl_balance DECIMAL(10, 2) DEFAULT 0.00,
      account_last_rec_date DATE,
      account_last_rec_amount DECIMAL(10, 2) DEFAULT 0.00,
      account_last_crate_date DATE,
      account_last_crate_nos INT DEFAULT 0,
      account_loan_balance DECIMAL(10, 2) DEFAULT 0.00,
      discrepancy_status VARCHAR(50) DEFAULT 'NONE',
      discrepancy_action VARCHAR(100),
      discrepancy_notes VARCHAR(250),
      verified_by VARCHAR(50),
      verified_at TIMESTAMP NULL,
      client_transaction_id VARCHAR(100) UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 6. Purchase Invoice Items
    `CREATE TABLE IF NOT EXISTS purchase_invoice_items (
      id VARCHAR(50) PRIMARY KEY,
      purchase_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      crate_quantity INT NOT NULL DEFAULT 0,
      packet_quantity INT NOT NULL DEFAULT 0,
      total_pieces INT NOT NULL DEFAULT 0,
      volume_weight DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
      bill_qty INT NOT NULL DEFAULT 0,
      verified_qty INT NOT NULL DEFAULT 0,
      rate DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      mrp DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      hsn_code VARCHAR(30) DEFAULT '',
      gst_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
      gst_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
      taxable_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      cgst_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      sgst_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      igst_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      line_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00
    ) ENGINE=InnoDB;`,

    // 6b. Purchase Physical Verifications
    `CREATE TABLE IF NOT EXISTS purchase_physical_verifications (
      id VARCHAR(50) PRIMARY KEY,
      purchase_invoice_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      expected_crates INT NOT NULL DEFAULT 0,
      expected_packets INT NOT NULL DEFAULT 0,
      expected_pieces INT NOT NULL DEFAULT 0,
      expected_volume_weight DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
      actual_crates INT NOT NULL DEFAULT 0,
      actual_packets INT NOT NULL DEFAULT 0,
      actual_pieces INT NOT NULL DEFAULT 0,
      actual_volume_weight DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
      difference_pieces INT NOT NULL DEFAULT 0,
      difference_volume_weight DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
      status VARCHAR(50) NOT NULL DEFAULT 'MATCHED',
      remarks VARCHAR(250),
      verified_by VARCHAR(50),
      verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ppv_invoice (purchase_invoice_id),
      INDEX idx_ppv_product (product_id)
    ) ENGINE=InnoDB;`,

    // 7. Allocations
    `CREATE TABLE IF NOT EXISTS allocations (
      id VARCHAR(50) PRIMARY KEY,
      date DATE NOT NULL,
      salesman_id VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 8. Allocation Items
    `CREATE TABLE IF NOT EXISTS allocation_items (
      id VARCHAR(50) PRIMARY KEY,
      allocation_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      qty INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB;`,

    // 9. Stock Movements
    `CREATE TABLE IF NOT EXISTS stock_movements (
      id VARCHAR(50) PRIMARY KEY,
      product_id VARCHAR(50) NOT NULL,
      quantity INT NOT NULL,
      movement_type ENUM('OPENING', 'PURCHASE', 'SALESMAN_ALLOCATION', 'SALE', 'CUSTOMER_RETURN', 'SALESMAN_RETURN', 'ADJUSTMENT', 'CLOSING') NOT NULL,
      source_type VARCHAR(50),
      source_id VARCHAR(50),
      from_location VARCHAR(50),
      to_location VARCHAR(50),
      user_id VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 10. Salesman Stock
    `CREATE TABLE IF NOT EXISTS salesman_stock (
      id VARCHAR(50) PRIMARY KEY,
      salesman_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      quantity INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 11. Attendance
    `CREATE TABLE IF NOT EXISTS attendance (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL,
      date DATE NOT NULL,
      check_in VARCHAR(10) NOT NULL,
      status ENUM('present', 'closed') NOT NULL DEFAULT 'present',
      closed_at VARCHAR(10),
      working_duration VARCHAR(20)
    ) ENGINE=InnoDB;`,

    // 12. Routes
    `CREATE TABLE IF NOT EXISTS routes (
      id VARCHAR(50) PRIMARY KEY,
      salesman_id VARCHAR(50) NOT NULL,
      route_name VARCHAR(100) NOT NULL,
      active BOOLEAN NOT NULL DEFAULT true
    ) ENGINE=InnoDB;`,

    // 13. Route Customers
    `CREATE TABLE IF NOT EXISTS route_customers (
      id VARCHAR(50) PRIMARY KEY,
      route_id VARCHAR(50) NOT NULL,
      customer_id VARCHAR(50) NOT NULL,
      sequence INT NOT NULL DEFAULT 0,
      visit_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    ) ENGINE=InnoDB;`,

    // 14. Sales
    `CREATE TABLE IF NOT EXISTS sales (
      id VARCHAR(50) PRIMARY KEY,
      date DATE NOT NULL,
      time VARCHAR(10) NOT NULL,
      customer_id VARCHAR(50) NOT NULL,
      salesman_id VARCHAR(50) NOT NULL,
      total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      received DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      status ENUM('paid', 'partial', 'pending') NOT NULL DEFAULT 'pending',
      mode ENUM('cash', 'upi', 'other') NOT NULL DEFAULT 'cash',
      client_transaction_id VARCHAR(100) UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 15. Sale Items
    `CREATE TABLE IF NOT EXISTS sale_items (
      id VARCHAR(50) PRIMARY KEY,
      sale_id VARCHAR(50) NOT NULL,
      product_id VARCHAR(50) NOT NULL,
      qty INT NOT NULL DEFAULT 0,
      rate DECIMAL(10, 2) NOT NULL DEFAULT 0.00
    ) ENGINE=InnoDB;`,

    // 16. Returns
    `CREATE TABLE IF NOT EXISTS returns (
      id VARCHAR(50) PRIMARY KEY,
      date DATE NOT NULL,
      salesman_id VARCHAR(50) NOT NULL,
      customer_id VARCHAR(50),
      product_id VARCHAR(50) NOT NULL,
      qty INT NOT NULL DEFAULT 0,
      reason VARCHAR(250) NOT NULL,
      client_transaction_id VARCHAR(100) UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 17. Payment Denominations
    `CREATE TABLE IF NOT EXISTS payment_denominations (
      id VARCHAR(50) PRIMARY KEY,
      sale_id VARCHAR(50) NOT NULL,
      denom_value INT NOT NULL,
      denom_count INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 18. Daily Closings
    `CREATE TABLE IF NOT EXISTS daily_closings (
      id VARCHAR(50) PRIMARY KEY,
      salesman_id VARCHAR(50) NOT NULL,
      date DATE NOT NULL,
      expected_stock JSON NOT NULL,
      actual_stock JSON NOT NULL,
      difference JSON NOT NULL,
      closed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      closed_by VARCHAR(50)
    ) ENGINE=InnoDB;`,

    // 19. Cash Transactions
    `CREATE TABLE IF NOT EXISTS cash_transactions (
      id VARCHAR(50) PRIMARY KEY,
      date DATE NOT NULL,
      time VARCHAR(10) NOT NULL,
      type ENUM('CUSTOMER_COLLECTION', 'SUPPLIER_PAYMENT', 'EXPENSE', 'OTHER_INFLOW', 'OPENING_BALANCE') NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      mode ENUM('cash', 'upi', 'bank', 'other') NOT NULL DEFAULT 'cash',
      reference_id VARCHAR(50),
      party_name VARCHAR(100),
      description VARCHAR(250),
      user_id VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 20. Customer Purchase Trends
    `CREATE TABLE IF NOT EXISTS customer_purchase_trends (
      id VARCHAR(50) PRIMARY KEY,
      customer_id VARCHAR(50) NOT NULL,
      normal_average DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      recent_average DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      decrease_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 21. Notifications
    `CREATE TABLE IF NOT EXISTS notifications (
      id VARCHAR(50) PRIMARY KEY,
      company_id VARCHAR(50) DEFAULT 'amman_distributors',
      recipient_user_id VARCHAR(50),
      type VARCHAR(50) NOT NULL DEFAULT 'info',
      title VARCHAR(150) NOT NULL,
      message VARCHAR(500) NOT NULL,
      body TEXT,
      target_url VARCHAR(250),
      entity_type VARCHAR(50),
      entity_id VARCHAR(50),
      event_key VARCHAR(150),
      priority VARCHAR(20) DEFAULT 'normal',
      read_status BOOLEAN NOT NULL DEFAULT false,
      read_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP NULL,
      INDEX idx_notif_recipient (recipient_user_id),
      INDEX idx_notif_read_at (read_at),
      INDEX idx_notif_created_at (created_at),
      INDEX idx_notif_event_key (event_key)
    ) ENGINE=InnoDB;`,

    // 22. Audit Logs
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50),
      action VARCHAR(100) NOT NULL,
      entity VARCHAR(50) NOT NULL,
      entity_id VARCHAR(50) NOT NULL,
      old_data JSON,
      new_data JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`,

    // 23. Daily Staff Availability
    `CREATE TABLE IF NOT EXISTS daily_staff_availability (
      id VARCHAR(50) PRIMARY KEY,
      business_date DATE NOT NULL,
      user_id VARCHAR(50) NOT NULL,
      role VARCHAR(50) NOT NULL,
      attendance_status VARCHAR(50) NOT NULL DEFAULT 'present',
      leave_status VARCHAR(50) NOT NULL DEFAULT 'available',
      is_available BOOLEAN NOT NULL DEFAULT true,
      reason VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_staff_avail_date (business_date),
      INDEX idx_staff_avail_user (user_id)
    ) ENGINE=InnoDB;`,

    // 24. Temporary Duty Assignments
    `CREATE TABLE IF NOT EXISTS temporary_duty_assignments (
      id VARCHAR(50) PRIMARY KEY,
      business_date DATE NOT NULL,
      assignment_type VARCHAR(50) NOT NULL,
      required_person_count INT NOT NULL DEFAULT 1,
      status VARCHAR(50) NOT NULL DEFAULT 'NOT_REQUIRED',
      primary_user_id VARCHAR(50),
      secondary_user_id VARCHAR(50),
      absent_staff_count INT NOT NULL DEFAULT 0,
      absent_staff_ids JSON,
      affected_routes JSON,
      reason VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      accepted_at TIMESTAMP NULL,
      completed_at TIMESTAMP NULL,
      INDEX idx_duty_date (business_date),
      INDEX idx_duty_status (status)
    ) ENGINE=InnoDB;`,

    // 25. Temporary Duty Members
    `CREATE TABLE IF NOT EXISTS temporary_duty_members (
      id VARCHAR(50) PRIMARY KEY,
      assignment_id VARCHAR(50) NOT NULL,
      user_id VARCHAR(50) NOT NULL,
      role VARCHAR(50) NOT NULL,
      sequence INT NOT NULL DEFAULT 1,
      acceptance_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
      accepted_at TIMESTAMP NULL,
      INDEX idx_duty_member_assignment (assignment_id),
      INDEX idx_duty_member_user (user_id)
    ) ENGINE=InnoDB;`,

    // 26. Assignment Stock Allocations
    `CREATE TABLE IF NOT EXISTS assignment_stock_allocations (
      id VARCHAR(50) PRIMARY KEY,
      assignment_id VARCHAR(50) NOT NULL,
      allocation_id VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_assign_alloc_assign (assignment_id)
    ) ENGINE=InnoDB;`,

    // 27. Assignment Audit Logs
    `CREATE TABLE IF NOT EXISTS assignment_audit_logs (
      id VARCHAR(50) PRIMARY KEY,
      assignment_id VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      performed_by VARCHAR(50) NOT NULL,
      old_status VARCHAR(50),
      new_status VARCHAR(50),
      metadata JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_audit_assign (assignment_id)
    ) ENGINE=InnoDB;`,

    // 28. Backup History
    `CREATE TABLE IF NOT EXISTS backup_history (
      id VARCHAR(50) PRIMARY KEY,
      file_name VARCHAR(150) NOT NULL,
      backup_type ENUM('FULL', 'SELECTIVE', 'MIGRATION', 'OPERATIONAL') NOT NULL DEFAULT 'FULL',
      created_by VARCHAR(50) NOT NULL,
      company_id VARCHAR(50) NOT NULL DEFAULT 'amman_distributors',
      size_bytes INT NOT NULL DEFAULT 0,
      records_count INT NOT NULL DEFAULT 0,
      files_count INT NOT NULL DEFAULT 0,
      is_encrypted BOOLEAN NOT NULL DEFAULT false,
      checksum_sha256 VARCHAR(64) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
      metadata JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_backup_company (company_id),
      INDEX idx_backup_created (created_at)
    ) ENGINE=InnoDB;`,

    // 29. Restore / Import History
    `CREATE TABLE IF NOT EXISTS restore_history (
      id VARCHAR(50) PRIMARY KEY,
      backup_id VARCHAR(50),
      backup_file_name VARCHAR(150),
      import_type ENUM('FULL_RESTORE', 'MERGE_IMPORT', 'DATA_IMPORT', 'MIGRATION_IMPORT') NOT NULL DEFAULT 'MERGE_IMPORT',
      performed_by VARCHAR(50) NOT NULL,
      records_imported INT NOT NULL DEFAULT 0,
      records_updated INT NOT NULL DEFAULT 0,
      records_skipped INT NOT NULL DEFAULT 0,
      conflicts_count INT NOT NULL DEFAULT 0,
      errors_count INT NOT NULL DEFAULT 0,
      duration_ms INT NOT NULL DEFAULT 0,
      status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
      reconciliation_report JSON,
      error_details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_restore_created (created_at)
    ) ENGINE=InnoDB;`,

    // 30. Push Subscriptions
    `CREATE TABLE IF NOT EXISTS push_subscriptions (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL,
      endpoint TEXT NOT NULL,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(255) NOT NULL,
      device_label VARCHAR(100),
      platform VARCHAR(50),
      user_agent VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      revoked_at TIMESTAMP NULL,
      last_delivery_at TIMESTAMP NULL,
      last_delivery_status VARCHAR(50),
      INDEX idx_sub_user (user_id),
      INDEX idx_sub_revoked (revoked_at)
    ) ENGINE=InnoDB;`,

    // 31. Notification Preferences
    `CREATE TABLE IF NOT EXISTS notification_preferences (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL UNIQUE,
      enabled BOOLEAN NOT NULL DEFAULT true,
      categories JSON,
      quiet_hours_enabled BOOLEAN NOT NULL DEFAULT false,
      quiet_hours_start VARCHAR(10) DEFAULT '22:00',
      quiet_hours_end VARCHAR(10) DEFAULT '06:00',
      sound_enabled BOOLEAN NOT NULL DEFAULT true,
      vibration_enabled BOOLEAN NOT NULL DEFAULT true,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_pref_user (user_id)
    ) ENGINE=InnoDB;`
  ];

  // Incremental column migration for existing notifications table
  const alterNotificationsColumns = [
    { name: "company_id", sql: "ALTER TABLE notifications ADD COLUMN company_id VARCHAR(50) DEFAULT 'amman_distributors'" },
    { name: "recipient_user_id", sql: "ALTER TABLE notifications ADD COLUMN recipient_user_id VARCHAR(50)" },
    { name: "body", sql: "ALTER TABLE notifications ADD COLUMN body TEXT" },
    { name: "target_url", sql: "ALTER TABLE notifications ADD COLUMN target_url VARCHAR(250)" },
    { name: "entity_type", sql: "ALTER TABLE notifications ADD COLUMN entity_type VARCHAR(50)" },
    { name: "entity_id", sql: "ALTER TABLE notifications ADD COLUMN entity_id VARCHAR(50)" },
    { name: "event_key", sql: "ALTER TABLE notifications ADD COLUMN event_key VARCHAR(150)" },
    { name: "priority", sql: "ALTER TABLE notifications ADD COLUMN priority VARCHAR(20) DEFAULT 'normal'" },
    { name: "read_at", sql: "ALTER TABLE notifications ADD COLUMN read_at TIMESTAMP NULL" },
    { name: "expires_at", sql: "ALTER TABLE notifications ADD COLUMN expires_at TIMESTAMP NULL" },
  ];

  try {
    for (const q of tableQueries) {
      await poolConnection.query(q);
    }

    // Safely check and add columns if upgrading existing notifications table
    for (const col of alterNotificationsColumns) {
      try {
        const [existing] = await poolConnection.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND COLUMN_NAME = ?`,
          [col.name]
        );
        if (Array.isArray(existing) && existing.length === 0) {
          await poolConnection.query(col.sql);
          console.log(`  Added missing column ${col.name} to notifications table.`);
        }
      } catch (err: any) {
        console.warn(`  Column check for ${col.name}:`, err.message);
      }
    }

    console.log("✔ All 31 MySQL tables verified and synchronized successfully.");
  } catch (err) {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  } finally {
    await poolConnection.end();
  }
}

runMigration();
