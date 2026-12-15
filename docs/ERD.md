# CRM Database ERD

```mermaid
erDiagram
  USER ||--o{ LEAD : "assigned representative"
  USER ||--o{ DEAL : "assigned representative"
  USER ||--o{ TASK : "assigned user"
  USER ||--o{ ACTIVITY : "created by"
  COMPANY ||--o{ CONTACT : "has"
  COMPANY ||--o{ LEAD : "associated"
  COMPANY ||--o{ DEAL : "associated"
  CONTACT ||--o{ LEAD : "associated"
  CONTACT ||--o{ DEAL : "associated"
  CONTACT ||--o{ TASK : "linked"
  LEAD ||--o{ DEAL : "creates"
  LEAD ||--o{ TASK : "follow-up"
  LEAD ||--o{ ACTIVITY : "history"
  DEAL ||--o{ TASK : "follow-up"
  DEAL ||--o{ ACTIVITY : "history"
  DEAL ||--o{ DEAL_STAGE_HISTORY : "stage changes"
  USER ||--o{ DEAL_STAGE_HISTORY : "changed by"

  USER {
    string id PK
    string name
    string email UK
    string passwordHash
    enum role
    boolean isActive
    datetime createdAt
    datetime updatedAt
  }
  LEAD {
    string id PK
    string name
    string email
    string phone
    string companyId FK
    string contactId FK
    enum source
    enum status
    enum priority
    string assignedToId FK
    string notes
    boolean archived
    datetime createdAt
    datetime updatedAt
  }
  COMPANY {
    string id PK
    string name
    string website
    string industry
    datetime createdAt
    datetime updatedAt
  }
  CONTACT {
    string id PK
    string name
    string email
    string phone
    string companyId FK
    datetime createdAt
    datetime updatedAt
  }
  DEAL {
    string id PK
    string title
    decimal value
    datetime expectedCloseDate
    enum stage
    string leadId FK
    string companyId FK
    string contactId FK
    string assignedToId FK
    boolean archived
    datetime createdAt
    datetime updatedAt
  }
  DEAL_STAGE_HISTORY {
    string id PK
    string dealId FK
    enum fromStage
    enum toStage
    string changedById FK
    datetime createdAt
  }
  TASK {
    string id PK
    string title
    string description
    datetime dueDate
    enum status
    string assignedToId FK
    string leadId FK
    string contactId FK
    string dealId FK
    string automationKey UK
    datetime createdAt
    datetime updatedAt
  }
  ACTIVITY {
    string id PK
    enum type
    string title
    string description
    string leadId FK
    string contactId FK
    string dealId FK
    string createdById FK
    datetime occurredAt
    datetime createdAt
    datetime updatedAt
  }
```

## Relationships in plain words

- A sales representative owns assigned leads, deals, and follow-up tasks.
- A company can have many contacts, leads, and deals.
- A lead can create deals and can have tasks and activity notes.
- A deal keeps every stage change in `DealStageHistory`.
- A task can be linked to a lead, contact, or deal. The unique `automationKey` prevents duplicate qualified-lead follow-up tasks.
